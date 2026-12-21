import { saveSoundConfig } from "../../actions";
import { Flash, type SearchParams } from "../../flash";
import { SoundTabs } from "../tabs";
import { soundForLeader } from "../view-data";
import { LabelView } from "./label-view";

export const dynamic = "force-dynamic";

export default async function LabelPage({ searchParams }: { searchParams: SearchParams }) {
  const flash = await searchParams;
  const data = await soundForLeader();
  return (
    <div className="wide-editor">
      <h1>Etiqueta da mesa</h1>
      <SoundTabs current="/som/mesa" />
      <Flash {...flash} />
      <LabelView faders={data.faders} saved={data.cfg} save={saveSoundConfig} />
    </div>
  );
}
