import { notFound } from "next/navigation";
import { Preview } from "./preview";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ account?: string }>;
}) {
  if (
    process.env.NODE_ENV !== "development" ||
    process.env.NEXT_PUBLIC_USE_MOCKS !== "true"
  )
    notFound();
  const { account } = await searchParams;
  return <Preview account={account ?? ""} />;
}
