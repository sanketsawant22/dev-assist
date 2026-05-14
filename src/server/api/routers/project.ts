import { z } from "zod";
import { createTRPCRouter, protectedProcedure } from "../trpc";
import { pollCommits } from "@/lib/github";
import { indexGithubRepo } from "@/lib/github-loader";
import { Upload } from "lucide-react";
import { get } from "http";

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

      console.log(`[Project ${project.id}] Created successfully`);

      // WAIT for commits to be indexed
      console.log(`[Project ${project.id}] Step 1/2: Polling commits...`);
      try {
        await pollCommits(project.id);
        console.log(`[Project ${project.id}] Step 1/2: Commit polling complete ✓`);
      } catch (error) {
        console.error(`[Project ${project.id}] Error polling commits:`, error);
      }

      (async () => {
        try {
          console.log(
            `[Project ${project.id}] Step 2/2: Indexing repository files (background)...`
          );
          await indexGithubRepo(project.id, input.githubUrl, input.githubToken);
          console.log(`[Project ${project.id}] Step 2/2: Repository indexing complete ✓`);
          console.log(`[Project ${project.id}] All indexing complete! 🎉`);
        } catch (error) {
          console.error(`[Project ${project.id}] Error during file indexing:`, error);
        }
      })();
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

  // Manual sync commits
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

        console.log(`[Project ${input.projectId}] Manual commit sync initiated`);

        // Sync all commits (pass true to fetch all commits from repo)
        const commits = await pollCommits(input.projectId, true);

        console.log(`[Project ${input.projectId}] Manual commit sync complete`);

        return {
          success: true,
          count: Array.isArray(commits) ? commits.length : 0,
          message: `Successfully synced ${Array.isArray(commits) ? commits.length : 0} commits`,
        };
      } catch (error) {
        console.error(`[Project ${input.projectId}] Error syncing commits:`, error);
        throw new Error(error instanceof Error ? error.message : "Failed to sync commits");
      }
    }),

  saveAnswer: protectedProcedure
    .input(
      z.object({
        projectId: z.string(),
        question: z.string(),
        fileReference: z.any(),
        answer: z.string(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      return await ctx.db.question.create({
        data: {
          projectId: input.projectId,
          question: input.question,
          fileReference: input.fileReference,
          answer: input.answer,
          userId: ctx.user.userId!,
        },
      });
    }),

  getIndexingStatus: protectedProcedure
    .input(
      z.object({
        projectId: z.string(),
      })
    )
    .query(async ({ ctx, input }) => {
      // Verify project belongs to user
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

      // Check if commits exist (Step 1 complete)
      const commitCount = await ctx.db.commit.count({
        where: {
          projectId: input.projectId,
        },
      });

      // Check if indexing has started (has any SourceCodeEmbedding records)
      const embeddingCount = await ctx.db.sourceCodeEmbedding.count({
        where: {
          projectId: input.projectId,
        },
      });

      // Indexing is in progress if:
      // - Commits exist (Step 1 done)
      // - But no embeddings yet (Step 2 not started or in progress)
      // OR embeddings exist but we're still processing (we can't detect this easily, so we assume complete if embeddings > 0)
      const isIndexing = commitCount > 0 && embeddingCount === 0;

      return {
        isIndexing,
        embeddingCount,
        commitCount,
      };
    }),

  getQuestions: protectedProcedure
    .input(
      z.object({
        projectId: z.string(),
      })
    )
    .query(async ({ ctx, input }) => {
      return ctx.db.question.findMany({
        where: {
          projectId: input.projectId,
        },
        include: {
          user: true,
        },
        orderBy: {
          createdAt: "desc",
        },
      });
    }),

  UploadMeeting: protectedProcedure
    .input(
      z.object({
        projectId: z.string(),
        meetingUrl: z.string(),
        name: z.string(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const meeting = await ctx.db.meeting.create({
        data: {
          projectId: input.projectId,
          meetingUrl: input.meetingUrl,
          name: input.name,
          status: "PROCESSING",
        },
      });

      return meeting;
    }),

  getMeetings: protectedProcedure
    .input(
      z.object({
        projectId: z.string(),
      })
    )
    .query(async ({ ctx, input }) => {
      return await ctx.db.meeting.findMany({
        where: {
          projectId: input.projectId,
        },
        include: {
          issues: true,
        },
        orderBy: {
          createdAt: "desc",
        },
      });
    }),

  deleteMeeting: protectedProcedure
    .input(
      z.object({
        meetingId: z.string(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      return await ctx.db.meeting.delete({
        where: {
          id: input.meetingId,
        },
      });
    }),

  getMeetingById: protectedProcedure
    .input(
      z.object({
        meetingId: z.string(),
      })
    )
    .query(async ({ ctx, input }) => {
      return await ctx.db.meeting.findFirst({
        where: {
          id: input.meetingId,
        },
        include: {
          issues: true,
        },
      });
    }),

  archiveProject: protectedProcedure
    .input(
      z.object({
        projectId: z.string(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      return await ctx.db.project.update({
        where: {
          id: input.projectId,
        },
        data: {
          deletedAt: new Date(),
        },
      });
    }),

  getTeamMembers: protectedProcedure
    .input(z.object({ projectId: z.string() }))
    .query(async ({ ctx, input }) => {
      return await ctx.db.userToProject.findMany({
        where: {
          projectId: input.projectId,
        },
        include: {
          user: true,
        },
      });
    }),
});
