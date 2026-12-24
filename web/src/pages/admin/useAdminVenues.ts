import { useQuery } from "@tanstack/react-query";
import { api, type VenueDetail } from "../../api";

export const useAdminVenues = () =>
  useQuery({ queryKey: ["admin", "venues"], queryFn: () => api<{ venues: VenueDetail[] }>("/admin/venues").then((r) => r.venues) });
