import { NextResponse } from "next/server";

type ReservationPayload = {
  name?: string;
  whatsapp?: string;
  checkIn?: string;
  checkOut?: string;
  guests?: number | string;
  unit?: string;
  notes?: string;
};

const requiredFields: Array<keyof ReservationPayload> = [
  "name",
  "whatsapp",
  "checkIn",
  "checkOut",
  "guests",
  "unit",
];

export async function POST(request: Request) {
  const scriptUrl = process.env.GOOGLE_SCRIPT_WEB_APP_URL;

  if (!scriptUrl) {
    return NextResponse.json(
      {
        success: false,
        error:
          "GOOGLE_SCRIPT_WEB_APP_URL belum diatur. Tambahkan URL Web App Google Apps Script ke environment variable.",
      },
      { status: 500 }
    );
  }

  let payload: ReservationPayload;

  try {
    payload = (await request.json()) as ReservationPayload;
  } catch {
    return NextResponse.json(
      { success: false, error: "Format data reservasi tidak valid." },
      { status: 400 }
    );
  }

  const hasMissingField = requiredFields.some((field) => {
    const value = payload[field];
    return value === undefined || value === null || String(value).trim() === "";
  });

  if (hasMissingField) {
    return NextResponse.json(
      { success: false, error: "Mohon lengkapi semua field wajib reservasi." },
      { status: 400 }
    );
  }

  const reservation = {
    name: String(payload.name).trim(),
    whatsapp: String(payload.whatsapp).trim(),
    checkIn: String(payload.checkIn).trim(),
    checkOut: String(payload.checkOut).trim(),
    guests: Number(payload.guests),
    unit: String(payload.unit).trim(),
    notes: payload.notes ? String(payload.notes).trim() : "",
    createdAt: new Date().toISOString(),
    source: "StayFlow Demo",
    status: "New",
  };

  if (!Number.isFinite(reservation.guests) || reservation.guests < 1) {
    return NextResponse.json(
      { success: false, error: "Jumlah tamu harus berupa angka minimal 1." },
      { status: 400 }
    );
  }

  try {
    const response = await fetch(scriptUrl, {
      method: "POST",
      headers: {
        // Pakai text/plain supaya lebih aman untuk Google Apps Script Web App
        "Content-Type": "text/plain;charset=utf-8",
      },
      body: JSON.stringify(reservation),
    });

    const responseText = await response.text();

    let appsScriptResponse: any;

    try {
      appsScriptResponse = JSON.parse(responseText);
    } catch {
      appsScriptResponse = {
        success: false,
        raw: responseText,
      };
    }

    console.log("Google Apps Script status:", response.status);
    console.log("Google Apps Script response:", appsScriptResponse);

    if (!response.ok) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Google Apps Script belum berhasil menerima data reservasi. HTTP response dari Apps Script tidak OK.",
          appsScriptStatus: response.status,
          appsScriptResponse,
        },
        { status: 502 }
      );
    }

    if (appsScriptResponse?.success !== true) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Google Apps Script menerima request, tapi gagal menyimpan data.",
          appsScriptStatus: response.status,
          appsScriptResponse,
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Reservasi berhasil dikirim ke Google Sheets.",
      appsScriptResponse,
    });
  } catch (error) {
    console.error("Fetch to Google Apps Script failed:", error);

    return NextResponse.json(
      {
        success: false,
        error:
          "Tidak dapat terhubung ke Google Apps Script. Periksa URL Web App dan koneksi server.",
        detail: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 502 }
    );
  }
}
