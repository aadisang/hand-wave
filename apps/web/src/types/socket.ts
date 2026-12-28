import type { WebSocket as PartySocket } from "partysocket";
import type { components } from "@/lib/inference/generated/openapi";

export type StreamResponse = components["schemas"]["StreamResponse"];
type StreamRequest = components["schemas"]["StreamRequest"];
type WithoutSequence<T> = T extends { sequence: number }
  ? Omit<T, "sequence">
  : never;
export type StreamRequestBody = WithoutSequence<StreamRequest>;

type PendingRequest = {
  resolve: (response: StreamResponse) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
};

export type SocketOwner = {
  socket: PartySocket;
  pending: Map<number, PendingRequest>;
  closed: boolean;
  ready: boolean;
};

export type ConnectionAttempt = {
  owner: SocketOwner;
  promise: Promise<SocketOwner>;
};
