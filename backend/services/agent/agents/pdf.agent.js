import { checkAgentLimit } from "../config/agentLimit.js";
import { getModel } from "../config/llm.model.js";
import { generatePDF } from "../utils/generatePDF.js";
import { getFileUrl } from "../utils/getFileUrl.js";
import { uploadFile } from "../utils/uploadFile.js";

export const pdfAgent = async (state) => {
  try {
    await checkAgentLimit(state.userId, "pdf");
    const llm = await getModel("pdf");
    const prompt = `You are an expert document writer.

Return ONLY valid JSON.

Do NOT return markdown.

Do NOT return explanations.

Structure:

{
"title":"",
"subtitle":"",
"sections":[
{
"heading":"",
"points":[]
}
]
}

Generate 4-8 sections.

Each section should have 3-6 concise bullet points.

Topic: 

${state.prompt}

`;

    const res = await llm.invoke(prompt);
    const data = JSON.parse(res.content);
    const pdfBuffer = await generatePDF(data);

    const fileName = `pdf-${Date.now()}.pdf`;

    const uploadedFile = await uploadFile(fileName, pdfBuffer, "application/pdf");

    const downloadUrl = await getFileUrl(uploadedFile);

    return {
      ...state,
      aiResponse: `# PDF Generated

**${data.title}**

📥 [Download PDF](${downloadUrl})`,
    };
  } catch (error) {
    return {
      ...state,
      aiResponse: error?.data?.message || "Failed to generate PDF 😓",
    };
  }
};
