import { NotesView } from "./NotesView";
import { useQuickNotesStore } from "./widgetStores";

export default function NotesWidget() {
  const text = useQuickNotesStore((state) => state.text);
  const setText = useQuickNotesStore((state) => state.setText);
  return <NotesView text={text} onChange={setText} />;
}
