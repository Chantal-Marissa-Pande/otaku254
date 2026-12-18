import { getStorage } from "firebase/storage";
import { app } from "../firebase";

// Uploads (weekly-thread videos, admin thumbnails). Kept out of firebase.ts so
// pages that never upload don't download the Storage SDK. Needs Firebase Storage switched on.
export const storage = getStorage(app);
