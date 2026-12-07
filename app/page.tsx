import Explorer from "@/components/Explorer";
import raw from "@/data/khoroo.json";
import type { RawKhorooData } from "@/lib/types";

// Клиент рүү зөвхөн газрын зураг, хорооны жагсаалтад хэрэгтэй талбарыг илгээнэ.
// Хуучин оноо/proxy талбар (foot_traffic, rent, data_quality, poi) дамжуулахгүй.
const khoroos = (raw as unknown as RawKhorooData).khoroos.map((k) => ({
  id: k.id, name: k.name, district: k.district, khoroo: k.khoroo, lat: k.lat, lng: k.lng, geometry: k.geometry,
}));

export default function Home() {
  return <Explorer khoroos={khoroos} />;
}
