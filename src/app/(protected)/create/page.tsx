"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Image from "next/image";
import { required } from "node_modules/zod/v4/core/util.cjs";
import React from "react";
import { useForm } from "react-hook-form";

type FormInput = {
  repoUrl: string;
  projectName: string;
  githubToken?: string;
};

const CreatePage = () => {
  const { register, handleSubmit, reset } = useForm<FormInput>();

  const onSubmit = async (data: FormInput) => {
    window.alert(JSON.stringify(data, null, 2));
    return true;
  };

  return (
    <div className="flex h-full items-center justify-center gap-12">
      <Image src={"/developer.svg"} height={180} width={180} alt="developer" />
      <div>
        <div>
          <h1 className="text-2xl font-semibold">Link your Github Repository</h1>
          <p className="text-muted-foreground text-sm">
            Enter the URL of your repository to link it to CodexMind
          </p>
        </div>
        <div className="h-4"></div>
        <div>
          <form onSubmit={handleSubmit(onSubmit)}>
            <Input
              {...(register("projectName"), { required: true })}
              placeholder="Project Name"
              required
            />
            <div className="h-2"></div>
            <Input
              {...(register("repoUrl"), { required: true })}
              placeholder="Github URL"
              type="url"
              required
            />
            <div className="h-2"></div>
            <Input {...register("githubToken")} placeholder="Github Token (Optional)" />
            <div className="h-4"></div>
            <Button type="submit">Create Project</Button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default CreatePage;
