import { useState, useRef } from "react";
import { useMutation } from "@tanstack/react-query";
import { DatabaseBackup, Upload, Download, CheckCircle2, AlertTriangle } from "lucide-react";
import { api, errorMessage } from "@/lib/api";
import { downloadBlob } from "@/lib/download";

export default function Backup() {
  const [confirmo, setConfirmo] = useState(false);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [mensaje, setMensaje] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  async function exportar() {
    try {
      const res = await api.get("/backup/export", { responseType: "blob" });
      if (res.data) {
        downloadBlob(res.data, `repair-backup-${new Date().toISOString().slice(0, 10)}.dump`);
        setMensaje("Copia de seguridad descargada correctamente.");
      }
    } catch (err) {
      setMensaje(errorMessage(err));
    }
  }

  const restaurar = useMutation({
    mutationFn: async (file: File) => {
      const res = await api.post("/backup/restore", file, {
        headers: { "Content-Type": "application/octet-stream" },
        timeout: 120000,
      });
      return res.data as { message: string };
    },
    onSuccess: (data) => {
      setMensaje(data.message ?? "Base de datos restaurada.");
      setArchivo(null);
      setConfirmo(false);
      if (inputRef.current) inputRef.current.value = "";
    },
    onError: (err) => setMensaje(errorMessage(err)),
  });

  function onSubmit() {
    if (!archivo) return;
    setMensaje("");
    restaurar.mutate(archivo);
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold">Backup y restauración</h1>

      <div className="card space-y-3">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-600 text-white">
            <DatabaseBackup size={20} />
          </div>
          <div>
            <h3 className="font-semibold">Exportar copia de seguridad</h3>
            <p className="text-sm text-gray-500">
              Descarga un respaldo completo de la base de datos (formato .dump). Usalo para restaurar el sistema en cualquier momento.
            </p>
          </div>
        </div>
        <button className="btn-primary" onClick={exportar}>
          <Download size={16} /> Descargar backup
        </button>
      </div>

      <div className="card space-y-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-500 text-white">
            <Upload size={20} />
          </div>
          <div>
            <h3 className="font-semibold">Restaurar base de datos</h3>
            <p className="text-sm text-gray-500">
              Subí un archivo .dump exportado previamente. El sistema reemplazará todos los datos actuales.
            </p>
          </div>
        </div>

        <input
          ref={inputRef}
          type="file"
          accept=".dump,.sql"
          className="input file:mr-3 file:rounded-lg file:border-0 file:bg-gray-100 file:px-3 file:py-1.5 file:text-sm file:font-medium dark:file:bg-gray-700"
          onChange={(e) => setArchivo(e.target.files?.[0] ?? null)}
        />

        <label className="flex items-start gap-2 text-sm text-gray-600 dark:text-gray-300">
          <input
            type="checkbox"
            className="mt-0.5 h-4 w-4 rounded border-gray-300 text-brand-600"
            checked={confirmo}
            onChange={(e) => setConfirmo(e.target.checked)}
          />
          <span>
            <AlertTriangle size={14} className="mr-1 inline text-amber-500" />
            Entiendo que esta acción <strong>elimina todos los datos actuales</strong> y los reemplaza por los del backup.
          </span>
        </label>

        <button
          type="button"
          className="btn-primary w-full disabled:cursor-not-allowed disabled:opacity-50"
          disabled={!archivo || !confirmo || restaurar.isPending}
          onClick={onSubmit}
        >
          {restaurar.isPending ? "Restaurando..." : "Restaurar backup"}
        </button>
      </div>

      {mensaje && (
        <div className={`flex items-center gap-2 rounded-lg border px-4 py-3 text-sm ${mensaje.includes("correctamente") ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300" : "border-red-200 bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300"}`}>
          {mensaje.includes("correctamente") ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
          {mensaje}
        </div>
      )}
    </div>
  );
}
