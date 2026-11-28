import "server-only";

/**
 * Parent links are owner-only under Prompt 3's RLS (parent_student_links insert/update need is_owner()).
 * Teachers may link parents ONLY if the institute deliberately applies supabase/optional/allow_teacher_parent_links.sql
 * AND sets TEACHERS_CAN_LINK_PARENTS=true so the interface and server agree. RLS still has the final say.
 */
export function canLinkParents(isOwner: boolean): boolean {
  return isOwner || process.env.TEACHERS_CAN_LINK_PARENTS === "true";
}
