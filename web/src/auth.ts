import { useQuery } from "@tanstack/react-query";
import { api, type User } from "./api";

export const useUser = () =>
  useQuery({ queryKey: ["me"], queryFn: () => api<{ user: User | null }>("/auth/me").then((r) => r.user) });
