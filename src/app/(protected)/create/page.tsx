"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import useRefetch from "@/hooks/use-refetch";
import useProject from "@/hooks/use-project";
import { api } from "@/trpc/react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import React from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

type FormInput = {
  repoUrl: string;
  projectName: string;
  githubToken?: string;
};

const CreatePage = () => {
  const { register, handleSubmit, reset } = useForm<FormInput>();
  const createProject = api.project.createProject.useMutation();
  const refetch = useRefetch();
  const { setProjectId } = useProject();
  const router = useRouter();

  function onSubmit(data: FormInput) {
    createProject.mutate(
      {
        githubUrl: data.repoUrl,
        name: data.projectName,
        githubToken: data.githubToken,
      },
      {
        onSuccess: (project) => {
          toast.success("Project created successfully");
          refetch();
          reset();
          // Set the newly created project as selected and redirect to dashboard with projectId
          setProjectId(project.id);
          router.push(`/dashboard?projectId=${project.id}`);
        },
        onError: () => {
          toast.error("Failed to create project");
        },
      }
    );
  }

  return (
    <div className="flex h-full items-center justify-center gap-12">
      <Image src={"/developer.svg"} height={180} width={180} alt="developer" />

      <div>
        <div>
          <h1 className="text-2xl font-semibold">Link your Github Repository</h1>
          <p className="text-muted-foreground text-sm">
            Enter the URL of your repository to link it to Dev-Assist
          </p>
        </div>

        <div className="h-4"></div>

        <form onSubmit={handleSubmit(onSubmit)}>
          <Input {...register("projectName", { required: true })} placeholder="Project Name" />
          <div className="h-2"></div>

          <Input {...register("repoUrl", { required: true })} placeholder="Github URL" type="url" />
          <div className="h-2"></div>

          <Input {...register("githubToken")} placeholder="Github Token (For private repositories)" />

          <div className="h-4"></div>

          <Button type="submit" disabled={createProject.isPending}>
            {createProject.isPending ? "Creating..." : "Create Project"}
          </Button>
        </form>
      </div>
    </div>
  );
};

export default CreatePage;
