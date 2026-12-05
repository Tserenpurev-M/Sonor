import Explorer from "@/components/Explorer";
import raw from "@/data/khoroo.json";
import type { KhorooData } from "@/lib/types";

const data = raw as unknown as KhorooData;

export default function Home() {
  return <Explorer data={data} />;
}
