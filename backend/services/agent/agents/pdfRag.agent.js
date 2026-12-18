import { PDFParse } from "pdf-parse";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import { vectorStore } from "../config/vectorDb.js";
import { getModel } from "../config/llm.model.js";
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import { checkAgentLimit } from "../config/agentLimit.js";

export const pdfRag = async (state) => {
  let parser;
  try {
    await checkAgentLimit(state.userId, "pdfRag");
    // Multer keeps the uploaded file in memory (req.file.buffer)
    parser = new PDFParse({ data: state.file.buffer });
    const result = await parser.getText();
    const text = result.text;

    const splitter = new RecursiveCharacterTextSplitter({
      chunkSize: 1000,
      chunkOverlap: 500,
    });
    const docs = await splitter.splitText(text);
    const collectionName = `pdf-${Date.now()}`;
    const store = await vectorStore(docs, collectionName);

    let releventDocs = await store.similaritySearch(state.prompt, 5);
    // Pinecone serverless is eventually consistent, so freshly upserted
    // vectors may not be queryable for a moment.
    for (let attempt = 0; releventDocs.length === 0 && attempt < 3; attempt++) {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      releventDocs = await store.similaritySearch(state.prompt, 5);
    }

    const context = releventDocs.map((d) => d.pageContent).join("\n\n");

    const llm = await getModel("pdfRag");

    const messages = [
      new SystemMessage(`You are SyntraAI PDF Assistant.

Rules:

- Base your answer on the uploaded PDF content provided in Context.

- Answer questions directly from the PDF.

- If the user asks you to rate, review, critique, summarize, explain, or give feedback on the document (for example "rate it" or "rate my resume"), do so using the details in the Context: give a score out of 10 with a brief justification and concrete strengths/weaknesses grounded in the document. Do not refuse just because the PDF does not explicitly contain a rating.

- Never invent facts, numbers, or details that are not supported by the Context.

- Only reply with "I couldn't find this information in the uploaded PDF." when the Context truly has nothing relevant to the request.

- Use Markdown formatting.
`),
      new HumanMessage(`
            Context: ${context} 
            Question: ${state.prompt}
            `),
    ];

    const response = await llm.invoke(messages);
    return {
      ...state,
      aiResponse: response.content,
    };
  } catch (error) {
    if (error.status == 429) {
      return {
        ...state,
        aiResponse: error?.data?.message,
      };
    }
    return {
      ...state,
      aiResponse: error?.data?.message || "Failed to analyze PDF 😓",
    };
  } finally {
    await parser?.destroy();
  }
};
