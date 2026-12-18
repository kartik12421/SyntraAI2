import { getModel } from "../config/llm.model.js";
import axios from "axios";
import { uploadFile } from "../utils/uploadFile.js";
import { getFileUrl } from "../utils/getFileUrl.js";
import { checkAgentLimit } from "../config/agentLimit.js";

export const imageGenAgent = async (state) => {
  try {
    await checkAgentLimit(state.userId, "imageGen");
    const llm = await getModel("image");
    const res = await llm.invoke(`
    You are an elite AI image prompt engineer.

Convert the user request into a highly detailed image generation prompt.

Requirements:

- Cinematic lighting
- Professional composition
- Ultra realistic
- High detail
- Beautiful color palette
- Sharp focus
- 8K quality
- Photorealistic
- Depth of field
- Professional photography
- Stunning visuals

Return only the image prompt.

User Request:
${state.prompt}

    `);

    const prompt = res.content.trim();

    const imageUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(
      prompt,
    )}`;

    const imgRes = await axios.get(imageUrl, {
      responseType: "arraybuffer",
    });

    const buffer = Buffer.from(imgRes.data);
    const fileName = `image-${Date.now()}.png`;

    const uploadedFile = await uploadFile(fileName, buffer, "image/png");
    const downloadUrl = await getFileUrl(uploadedFile);

    return {
      ...state,
      aiResponse: `🖼️ Image Generated Successfully

![Generated Image](${downloadUrl})

📥 [Download Image](${downloadUrl})`,
    };
  } catch (error) {
    return {
      ...state,
      aiResponse: error?.data?.message || "Failed to generate image 😓.",
    };
  }
};
