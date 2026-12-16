import mongoose from "mongoose";
export function atlasUri() {
  const uri = process.env.MONGODB_URI;
  if (
    !uri?.startsWith("mongodb+srv://") ||
    !/^mongodb\+srv:\/\/(?:[^/]*@)?[\w.-]+\.mongodb\.net\/[\w-]+(?:\?|$)/i.test(
      uri,
    )
  ) {
    throw Error(
      "Set MONGODB_URI to an Atlas SRV URI including a dedicated database name.",
    );
  }
  return uri;
}
export async function connectAtlas() {
  return mongoose.connect(atlasUri(), { serverSelectionTimeoutMS: 10000 });
}
export async function closeAtlas() {
  await mongoose.disconnect();
}
