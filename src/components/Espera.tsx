// Círculo que gira junto al texto mientras algo se guarda, se lee o se crea: <Espera>Guardando…</Espera>
export const Espera = ({ children }: { children: string }) => <span className="inline-flex items-center gap-2"><span className="giro shrink-0" aria-hidden="true" />{children}</span>;
