import { CaseScreen } from "../../../../features/app/case-screen";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <CaseScreen id={(await params).id} />;
}
