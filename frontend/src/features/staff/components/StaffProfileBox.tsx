import { useStaffPerson } from "../api";
import { ModerationActions } from "./ModerationActions";
import { StaffNotes } from "./StaffNotes";

export function StaffProfileBox({ username }: { username: string }) {
  const { data } = useStaffPerson(username);
  if (!data?.canModerate) return null;

  return (
    <div className="grid items-start gap-6 md:grid-cols-2">
      <ModerationActions detail={data} />
      <StaffNotes detail={data} />
    </div>
  );
}
