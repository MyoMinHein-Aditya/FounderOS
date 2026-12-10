import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import api from "../api/axios";

export function useStartups() {
  return useQuery({
    queryKey: ["startups"],
    queryFn: async () => (await api.get("/startup/get_startups", { params: { limit: 100 } })).data
  });
}

// Startup list plus a selection that defaults to the first startup.
export function useStartupSelection() {
  const query = useStartups();
  const startups = query.data || [];
  const [chosen, setChosen] = useState("");
  const selectedId = chosen || (startups.length ? String(startups[0].id) : "");
  return { ...query, startups, selectedId, setSelectedId: setChosen };
}
