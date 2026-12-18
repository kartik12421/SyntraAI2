import { checkAgentLimit } from "../config/agentLimit.js";
import { getModel } from "../config/llm.model.js";
import { generatePPT } from "../utils/generatePPT.js";
import { getFileUrl } from "../utils/getFileUrl.js";
import { uploadFile } from "../utils/uploadFile.js";

export const pptAgent = async (state) => {
  try {
    await checkAgentLimit(state.userId, "ppt");
    const llm = await getModel("ppt");
    const prompt = `You are a professional presentation designer.

        Return ONLY valid JSON.

Format:

{
  "title": "",
  "subtitle": "",
  "slides": [
    {
      "title": "",
      "points": [
        "",
        "",
        "",
        ""
      ]
    }
  ]
}

Rules:

- Generate exactly 6 content slides.
- Each slide should have 4-6 concise bullet points.
- No markdown.
- No explanation.
- No code block.
- Return ONLY JSON.

Topic:
${state.prompt}
        `;

    const res = await llm.invoke(prompt);
    const rawContent = res.content.trim();
    const jsonContent = rawContent.replace(/^```(?:json)?\s*|\s*```$/g, "");
    const data = JSON.parse(jsonContent);
    const ppt = await generatePPT(data);
    // upload to object storage
    const buffer = await ppt.write({
      outputType: "nodebuffer",
    });
    const fileName = `ppt-${Date.now()}.pptx`;
    const uploadedFile = await uploadFile(
      fileName,
      buffer,
      "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    );
    // create a signed download link
    const downloadUrl = await getFileUrl(uploadedFile);

    return {
      ...state,
      aiResponse: `# Presentation Generated 👍

**${data.title}**

❤️ [Download PPT](${downloadUrl})`,
    };
  } catch (error) {
    return {
      ...state,
      aiResponse: error?.data?.message || "Failed to generate PPT 😓",
    };
  }
};
