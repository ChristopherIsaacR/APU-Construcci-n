// Lo único que usamos de react-dom; evita instalar @types/react-dom solo para esto
declare module "react-dom" { export function useFormStatus(): { pending: boolean } }
