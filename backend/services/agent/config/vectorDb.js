import { Pinecone } from "@pinecone-database/pinecone";
import { PineconeStore } from "@langchain/pinecone";
import { embeddings } from "./embedding.js";
import dotenv from "dotenv";
dotenv.config();

const INDEX_NAME = process.env.PINECONE_INDEX_NAME || "syntraai-pdf-rag";
const INDEX_DIMENSION = 3072; // gemini-embedding-001 default output size
const PINECONE_CLOUD = process.env.PINECONE_CLOUD || "aws";
const PINECONE_REGION = process.env.PINECONE_REGION || "us-east-1";

let pineconeClient;
let indexReadyPromise;

const getPinecone = () => {
  if (!process.env.PINECONE_API_KEY) {
    throw new Error("PINECONE_API_KEY is not set");
  }
  if (!pineconeClient) {
    pineconeClient = new Pinecone({ apiKey: process.env.PINECONE_API_KEY });
  }
  return pineconeClient;
};

const waitUntilReady = async (pc) => {
  for (let attempt = 0; attempt < 30; attempt++) {
    const description = await pc.describeIndex(INDEX_NAME);
    if (description.status?.ready) return description;
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
  throw new Error(`Pinecone index "${INDEX_NAME}" is not ready yet`);
};

const ensureIndex = () => {
  if (!indexReadyPromise) {
    indexReadyPromise = (async () => {
      const pc = getPinecone();
      const { indexes = [] } = await pc.listIndexes();
      const existing = indexes.find((index) => index.name === INDEX_NAME);

      if (existing) {
        const description = await pc.describeIndex(INDEX_NAME);
        if (description.dimension !== INDEX_DIMENSION) {
          throw new Error(
            `Pinecone index "${INDEX_NAME}" has dimension ${description.dimension}, expected ${INDEX_DIMENSION}`
          );
        }
        if (!description.status?.ready) {
          await waitUntilReady(pc);
        }
        return;
      }

      await pc.createIndex({
        name: INDEX_NAME,
        dimension: INDEX_DIMENSION,
        metric: "cosine",
        spec: {
          serverless: {
            cloud: PINECONE_CLOUD,
            region: PINECONE_REGION,
          },
        },
      });
      await waitUntilReady(pc);
    })().catch((error) => {
      indexReadyPromise = undefined;
      throw error;
    });
  }
  return indexReadyPromise;
};

export const vectorStore = async (docs, collectionName) => {
  const pc = getPinecone();
  await ensureIndex();
  const pineconeIndex = pc.index(INDEX_NAME);

  return await PineconeStore.fromTexts(docs, { source: "pdf" }, embeddings, {
    pineconeIndex,
    namespace: collectionName,
  });
};
