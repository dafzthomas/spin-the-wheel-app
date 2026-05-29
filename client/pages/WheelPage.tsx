import { useParams } from "lakebed/client";

export function WheelPage() {
  const { slug } = useParams<{ slug: string }>();
  return <main className="p-8">Wheel: {slug} (todo)</main>;
}
