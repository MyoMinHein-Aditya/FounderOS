import { useQuery } from "@tanstack/react-query";
import api from "../api/axios";
import { getToken } from "../utils/auth";

export function useMe() {
  return useQuery({
    queryKey: ["me"],
    queryFn: async () => (await api.get("/auth/me")).data,
    enabled: !!getToken(),
    retry: false,
    staleTime: 60_000
  });
}
