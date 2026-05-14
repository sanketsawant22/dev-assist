"use client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { uploadFile } from "@/lib/firebase";
import { cn } from "@/lib/utils";
import { Presentation, Upload } from "lucide-react";
import React from "react";
import { useDropzone } from "react-dropzone";
import { toast } from "sonner";
import { CircularProgressbar, buildStyles } from "react-circular-progressbar";
import { api } from "@/trpc/react";
import useProject from "@/hooks/use-project";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import axios from "axios";

const MeetingCard = () => {
  const { project } = useProject();
  const router = useRouter();

  const processMeeting = useMutation({
    mutationFn: async (data: { meetingUrl: string; meetingId: string; projectId: string }) => {
      const { meetingUrl, meetingId, projectId } = data;
      const response = await axios.post(`/api/process-meeting`, {
        meetingUrl,
        meetingId,
        projectId,
      });
      return response.data;
    },
  });

  const [progress, setProgress] = React.useState(0);
  const [isUploading, setIsUploading] = React.useState(false);
  const uploadMeeting = api.project.UploadMeeting.useMutation();
  const { getRootProps, getInputProps } = useDropzone({
    accept: {
      "audio/*": [".mp3", ".wav", ".m4a"],
    },
    multiple: false,
    maxSize: 50_000_000,
    onDrop: async (acceptedFiles) => {
      if (!project) return;
      setIsUploading(true);
      const file = acceptedFiles[0];
      if (!file) return;
      const downloadURL = (await uploadFile(file as File, setProgress)) as string;
      //   console.log("Download URL:", downloadURL);
      uploadMeeting.mutate(
        {
          projectId: project.id,
          meetingUrl: downloadURL,
          name: file?.name,
        },
        {
          onSuccess: (meeting) => {
            router.push("/meetings");
            toast.success("Meeting uploaded successfully!");
            processMeeting.mutateAsync({
              meetingUrl: downloadURL,
              meetingId: meeting.id,
              projectId: project.id,
            });
          },
          onError: (error) => {
            console.error("Upload error:", error);
            toast.error("Failed to upload meeting. Please try again.");
          },
        }
      );
      setIsUploading(false);
    },
  });

  return (
    <Card {...getRootProps()} className="col-span-2 flex flex-col items-center justify-center p-5">
      {!isUploading && (
        <>
          <Presentation className="mb-0.5 h-10 w-10 animate-bounce" />
          <p className="mb-0.5 text-sm leading-none font-semibold text-gray-900">
            Create a new meeting
          </p>
          <p className="text-center text-sm leading-none text-gray-500">
            Analyse your meeting with Codexmind <br /> Powered by AI
          </p>
          <div>
            <Button disabled={isUploading} className="hover:cursor-pointer">
              <Upload className="mr-1.5 -ml-0.5 h-5 w-5" aria-hidden="true" />
              Upload Meeting
              <input className="hidden" {...getInputProps()} />
            </Button>
          </div>
        </>
      )}
      {isUploading && (
        <div>
          <CircularProgressbar
            value={progress}
            text={`${progress}`}
            className="size-20"
            styles={buildStyles({
              pathColor: "#2563eb",
              textColor: "#2563eb",
            })}
          />
          <p className="text-center text-sm text-gray-500">Uploading your meeting...</p>
        </div>
      )}
    </Card>
  );
};

export default MeetingCard;
