declare module "next/server" {
  export const NextResponse: {
    json: (body: unknown, init?: ResponseInit) => Response;
  };
}
