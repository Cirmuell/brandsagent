// Ambient type definitions for Deno and Supabase Edge Functions in TypeScript IDEs

declare module "https://deno.land/std@0.168.0/http/server.ts" {
  export function serve(
    handler: (req: Request) => Response | Promise<Response>,
    options?: { port?: number; [key: string]: any }
  ): void;
}

declare module "https://esm.sh/@supabase/supabase-js@2.7.1" {
  export function createClient(
    supabaseUrl: string,
    supabaseKey: string,
    options?: any
  ): any;
}

declare module "https://*" {
  const content: any;
  export default content;
  export const serve: any;
  export const createClient: any;
}

declare module "npm:*" {
  const content: any;
  export default content;
  export const corsHeaders: any;
  export const createClient: any;
  export const z: any;
  export const extractText: any;
  export const getDocumentProxy: any;
}

declare const Deno: {
  serve(handler: (req: Request) => Response | Promise<Response>): void;
  env: {
    get(key: string): string | undefined;
    set?(key: string, value: string): void;
    delete?(key: string): void;
    toObject?(): Record<string, string>;
  };
  [key: string]: any;
};
