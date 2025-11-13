import { z } from "zod";
import { createTRPCRouter, protectedProcedure } from "../trpc";

export const projectRouter = createTRPCRouter({
  createProject: protectedProcedure
    .input(
      z.object({
        name: z.string(),
        githubUrl: z.string(),
        githubToken: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }: { ctx: any; input: any }) => {
      const userId = ctx.auth.userId;

      const project = await ctx.db.project.create({
        data: {
          githubUrl: input.githubUrl,
          name: input.name,
          userToProject: {
            create: { userId },
          },
        },
      });

      return project;
    }),

  getProjects: protectedProcedure.query(async ({ ctx }: { ctx: any }) => {
    const userId = ctx.auth.userId;

    return await ctx.db.project.findMany({
      where: {
        userToProject: {
          some: { userId },
        },
        deletedAt: null,
      },
      orderBy: { createdAt: "desc" },
    });
  }),
});
