import { app } from "../../../../lib/server/app";

const handle = async (req: Request) => (await app()).auth.handler(req);

export { handle as GET, handle as POST };
