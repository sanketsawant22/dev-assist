import { z } from "zod";
import { createTRPCRouter, protectedProcedure } from "../trpc";
import { pollCommits } from "@/lib/github";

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
      const project = await ctx.db.project.create({
        data: {
          githubUrl: input.githubUrl,
          name: input.name,
          userToProjects: {
            create: {
              userId: ctx.user.userId!,
            },
          },
        },
      });

      await pollCommits(project.id);
      return project;
    }),

  getProjects: protectedProcedure.query(async ({ ctx }: { ctx: any }) => {
    return await ctx.db.project.findMany({
      where: {
        userToProjects: {
          some: {
            userId: ctx.user.userId!,
          },
        },
        deletedAt: null,
      },
      orderBy: { createdAt: "desc" },
    });
  }),

  getCommit: protectedProcedure
    .input(
      z.object({
        projectId: z.string(),
        limit: z.number().min(1).max(100).default(5),
        cursor: z.string().nullish(),
      })
    )
    .query(async ({ ctx, input }) => {
      const { projectId, limit, cursor } = input;

      // Verify project belongs to user
      const project = await ctx.db.project.findFirst({
        where: {
          id: projectId,
          userToProjects: {
            some: {
              userId: ctx.user.userId!,
            },
          },
          deletedAt: null,
        },
      });

      if (!project) {
        throw new Error("Project not found or unauthorized");
      }

      const commits = await ctx.db.commit.findMany({
        where: {
          projectId,
          ...(cursor
            ? {
                commitDate: {
                  lt: new Date(parseInt(cursor)),
                },
              }
            : {}),
        },
        take: limit + 1, // Get one extra to check if there are more
        orderBy: { commitDate: "desc" },
      });

      let nextCursor: typeof cursor = null;
      if (commits.length > limit) {
        const nextItem = commits.pop();
        nextCursor = new Date(nextItem!.commitDate).getTime().toString();
      }

      return {
        commits,
        nextCursor,
      };
    }),

  // New mutation to manually sync commits
  syncCommits: protectedProcedure
    .input(
      z.object({
        projectId: z.string(),
      })
    )
    .mutation(async ({ ctx, input }: { ctx: any; input: any }) => {
      try {
        // Verify the project belongs to the user
        const project = await ctx.db.project.findFirst({
          where: {
            id: input.projectId,
            userToProjects: {
              some: {
                userId: ctx.user.userId!,
              },
            },
            deletedAt: null,
          },
        });

        if (!project) {
          throw new Error("Project not found or unauthorized");
        }

        // Sync all commits (pass true to fetch all commits from repo)
        const commits = await pollCommits(input.projectId, true);

        return {
          success: true,
          count: Array.isArray(commits) ? commits.length : 0,
          message: `Successfully synced ${Array.isArray(commits) ? commits.length : 0} commits`,
        };
      } catch (error) {
        console.error("Error syncing commits:", error);
        throw new Error(error instanceof Error ? error.message : "Failed to sync commits");
      }
    }),
});
