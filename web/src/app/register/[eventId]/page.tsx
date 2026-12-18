import { redirect } from "next/navigation";

type Props = { params: Promise<{ eventId: string }> };

/**
 * Standalone registration page removed (owner request).
 * Registration now happens directly on event cards via POST /api/events/:id/register.
 * Redirect to the event details page.
 */
export default async function RegistrationRedirectPage({ params }: Props) {
  const { eventId } = await params;
  redirect(`/events/${eventId}`);
}
