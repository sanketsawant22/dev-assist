import { error } from "console";
import { initializeApp } from "firebase/app";
import { getDownloadURL, getStorage, ref, uploadBytesResumable } from "firebase/storage";

const firebaseConfig = {
  apiKey: "AIzaSyDP91TAe-4MGOxFnHETNGSmeUmxgZtu4UE",
  authDomain: "codexmind-2ae5f.firebaseapp.com",
  projectId: "codexmind-2ae5f",
  storageBucket: "codexmind-2ae5f.firebasestorage.app",
  messagingSenderId: "1046027812144",
  appId: "1:1046027812144:web:4733b2f36492659a709cf5",
};

const app = initializeApp(firebaseConfig);
export const storage = getStorage(app);

export async function uploadFile(file: File, setProgress?: (progress: number) => void) {
  return new Promise((resolve, reject) => {
    try {
      const storageRef = ref(storage, file.name);
      const uploadTask = uploadBytesResumable(storageRef, file);
      uploadTask.on(
        "state_changed",
        (snapshot) => {
          const progress = Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100);
          if (setProgress) setProgress(progress);
          switch (snapshot.state) {
            case "paused":
              console.log("Upload is paused");
              break;
            case "running":
              console.log("Upload is running");
              break;
          }
        },
        (error) => {
          console.error("Upload failed:", error);
          reject(error);
        },
        () => {
          getDownloadURL(uploadTask.snapshot.ref).then((downloadURL) => {
            console.log("File available at", downloadURL);
            resolve(downloadURL as string);
          });
        }
      );
    } catch (error) {
      console.error("Error uploading file:", error);
      reject(error);
    }
  });
}
