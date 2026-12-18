import { redirect } from "next/navigation";

/**
 * Alias route requested by menu spec.
 * The canonical registered-events page lives at /my-events.
 */
export default function RegisteredEventsAliasPage() {
  redirect("/my-events");
}
