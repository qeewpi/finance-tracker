declare global {
  interface Window {
    google?: {
      script?: {
        run: {
          withSuccessHandler: <T>(cb: (res: T) => void) => {
            withFailureHandler: (cb: (err: Error) => void) => Record<
              string,
              (...args: unknown[]) => void
            >;
          };
        };
      };
    };
  }
}

export function runGas<T = unknown>(fnName: string, ...args: unknown[]): Promise<T> {
  return new Promise((resolve, reject) => {
    const runner = window.google?.script?.run;
    if (!runner) {
      reject(new Error(`Google Apps Script runtime unavailable (${fnName})`));
      return;
    }
    const chain = runner
      .withSuccessHandler((res) => resolve(res as T))
      .withFailureHandler((err) => reject(err instanceof Error ? err : new Error(String(err))));

    if (typeof chain[fnName] !== "function") {
      reject(new Error(`Server function "${fnName}" not found in Code.gs`));
      return;
    }
    chain[fnName](...args);
  });
}

export function formatPesoParts(value: number): { whole: string; cents: string; sign: string } {
  const num = Number(value) || 0;
  const sign = num < 0 ? "-" : "";
  const abs = Math.abs(num);
  const [whole, cents] = abs.toFixed(2).split(".");
  const formattedWhole = Number(whole).toLocaleString("en-PH");
  return { whole: formattedWhole, cents, sign };
}

export function formatPesoCompact(value: number): string {
  const num = Number(value) || 0;
  const sign = num < 0 ? "-" : "";
  const abs = Math.abs(num);
  return `${sign}₱${abs.toLocaleString("en-PH", {
    minimumFractionDigits: abs % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatWholePeso(value: number): string {
  const num = Number(value) || 0;
  const sign = num < 0 ? "-" : "";
  const abs = Math.abs(num);
  return `${sign}₱${Math.round(abs).toLocaleString("en-PH")}`;
}
