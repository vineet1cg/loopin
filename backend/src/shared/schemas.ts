import { z } from 'zod';
import { MAX_MESSAGE_LENGTH, MAX_POLL_OPTIONS, MIN_POLL_OPTIONS } from './constants';

export const MessageTypeSchema = z.enum(['TEXT', 'IMAGE', 'AUDIO', 'POLL', 'TASK']);
export type MessageType = z.infer<typeof MessageTypeSchema>;

export const ConversationTypeSchema = z.enum(['DIRECT', 'GROUP']);
export type ConversationType = z.infer<typeof ConversationTypeSchema>;

export const MemberRoleSchema = z.enum(['ADMIN', 'MEMBER']);
export type MemberRole = z.infer<typeof MemberRoleSchema>;

export const TaskStatusSchema = z.enum(['OPEN', 'IN_PROGRESS', 'DONE']);
export type TaskStatus = z.infer<typeof TaskStatusSchema>;

export const RegisterSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(60),
  email: z.string().trim().email('Enter a valid email address').toLowerCase(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128),
});
export type RegisterInput = z.infer<typeof RegisterSchema>;

export const LoginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});
export type LoginInput = z.infer<typeof LoginSchema>;

export const RefreshTokenSchema = z.object({
  refreshToken: z.string().min(16, 'Refresh token is required'),
});
export type RefreshTokenInput = z.infer<typeof RefreshTokenSchema>;

export const LogoutSchema = z.object({
  refreshToken: z.string().optional(),
});
export type LogoutInput = z.infer<typeof LogoutSchema>;

export const ChangePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z
    .string()
    .min(8, 'New password must be at least 8 characters')
    .max(128),
});
export type ChangePasswordInput = z.infer<typeof ChangePasswordSchema>;

export const UpdateProfileSchema = z.object({
  name: z.string().trim().min(2).max(60).optional(),
  bio: z.string().trim().max(160).optional(),
  avatarUrl: z.string().trim().url().nullable().optional(),
});
export type UpdateProfileInput = z.infer<typeof UpdateProfileSchema>;

export const CreateConversationSchema = z
  .object({
    type: ConversationTypeSchema,
    title: z.string().trim().min(1).max(80).optional(),
    description: z.string().trim().max(240).optional(),
    memberIds: z.array(z.string().min(1)).min(1, 'Select at least one member'),
  })
  .superRefine((val, ctx) => {
    if (val.type === 'GROUP' && (!val.title || val.title.trim().length < 2)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['title'],
        message: 'Group chats require a title of at least 2 characters',
      });
    }
    if (val.type === 'DIRECT' && val.memberIds.length !== 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['memberIds'],
        message: 'Direct messages require exactly one recipient',
      });
    }
  });
export type CreateConversationInput = z.infer<typeof CreateConversationSchema>;

export const AddMembersSchema = z.object({
  memberIds: z.array(z.string().min(1)).min(1).max(50),
});
export type AddMembersInput = z.infer<typeof AddMembersSchema>;

export const CreatePollPayloadSchema = z.object({
  question: z.string().trim().min(2, 'Poll question is required').max(240),
  options: z
    .array(z.string().trim().min(1, 'Option cannot be empty').max(100))
    .min(MIN_POLL_OPTIONS, `Provide at least ${MIN_POLL_OPTIONS} options`)
    .max(MAX_POLL_OPTIONS, `Maximum ${MAX_POLL_OPTIONS} options allowed`),
  allowsMultiple: z.boolean().optional().default(false),
});
export type CreatePollPayload = z.infer<typeof CreatePollPayloadSchema>;

export const SendMessageSchema = z
  .object({
    clientTempId: z.string().trim().min(1).max(120).optional(),
    type: MessageTypeSchema.default('TEXT'),
    body: z.string().max(MAX_MESSAGE_LENGTH).optional().default(''),
    mediaUrl: z.string().trim().min(1).max(1024).nullable().optional(),
    mediaMimeType: z.string().trim().max(120).nullable().optional(),
    mediaDurationMs: z.number().int().nonnegative().max(3600_000).nullable().optional(),
    replyToId: z.string().min(1).nullable().optional(),
    poll: CreatePollPayloadSchema.optional(),
  })
  .superRefine((val, ctx) => {
    if (val.type === 'TEXT' && val.body.trim().length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['body'],
        message: 'Message text cannot be empty',
      });
    }
    if ((val.type === 'IMAGE' || val.type === 'AUDIO') && !val.mediaUrl) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['mediaUrl'],
        message: `${val.type} messages require a mediaUrl`,
      });
    }
    if (val.type === 'POLL' && !val.poll) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['poll'],
        message: 'POLL messages require poll question and options',
      });
    }
  });
export type SendMessageInput = z.infer<typeof SendMessageSchema>;

export const EditMessageSchema = z.object({
  body: z.string().trim().min(1, 'Message text cannot be empty').max(MAX_MESSAGE_LENGTH),
});
export type EditMessageInput = z.infer<typeof EditMessageSchema>;

export const ReactionSchema = z.object({
  emoji: z.string().trim().min(1).max(16),
});
export type ReactionInput = z.infer<typeof ReactionSchema>;

export const VotePollSchema = z.object({
  optionId: z.string().min(1),
});
export type VotePollInput = z.infer<typeof VotePollSchema>;

export const CreateTaskSchema = z.object({
  title: z.string().trim().min(2, 'Task title must be at least 2 characters').max(200),
  description: z.string().trim().max(1000).nullable().optional(),
  assigneeId: z.string().min(1).nullable().optional(),
  dueAt: z.string().datetime().nullable().optional(),
  sourceMessageId: z.string().min(1).nullable().optional(),
});
export type CreateTaskInput = z.infer<typeof CreateTaskSchema>;

export const UpdateTaskSchema = z.object({
  title: z.string().trim().min(2).max(200).optional(),
  description: z.string().trim().max(1000).nullable().optional(),
  status: TaskStatusSchema.optional(),
  assigneeId: z.string().min(1).nullable().optional(),
  dueAt: z.string().datetime().nullable().optional(),
});
export type UpdateTaskInput = z.infer<typeof UpdateTaskSchema>;
