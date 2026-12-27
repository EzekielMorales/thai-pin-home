"use client";

import { useEffect, useState } from "react";
import { SystemSettings } from "@/types";
import { generatePromptPayQrDataUrl } from "@/lib/promptpay";
import { CheckCircle2, QrCode, UploadCloud, X } from "lucide-react";

interface PaymentQrBoxProps {
  settings: SystemSettings;
  slipFile: File | null;
  onSelectSlip: (file: File | null) => void;
  subtitle?: string;
}

export default function PaymentQrBox({
  settings,
  slipFile,
  onSelectSlip,
  subtitle = "ค่าบริการปักหมุดแสดงบนแผนที่ 30 วัน",
}: PaymentQrBoxProps) {
  const [generatedQr, setGeneratedQr] = useState<string>("");
  const [slipPreview, setSlipPreview] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (settings.custom_qr_url) {
      setGeneratedQr(settings.custom_qr_url);
      return;
    }
    generatePromptPayQrDataUrl(
      settings.promptpay_id || "0812345678",
      settings.monthly_price
    )
      .then((url) => {
        if (active) setGeneratedQr(url);
      })
      .catch(() => {
        if (active) setGeneratedQr("");
      });
    return () => {
      active = false;
    };
  }, [settings.custom_qr_url, settings.promptpay_id, settings.monthly_price]);

  useEffect(() => {
    if (!slipFile) {
      setSlipPreview(null);
      return;
    }
    const objUrl = URL.createObjectURL(slipFile);
    setSlipPreview(objUrl);
    return () => URL.revokeObjectURL(objUrl);
  }, [slipFile]);

  return (
    <div className="rounded-3xl border border-emerald-200 bg-gradient-to-br from-emerald-50/70 via-white to-teal-50/50 p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-100 pb-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-600 text-white">
            <QrCode className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">
              ชำระเงินและแนบสลิปโอนเงิน
            </h3>
            <p className="text-xs text-slate-500">{subtitle}</p>
          </div>
        </div>
        <div className="rounded-2xl bg-emerald-600 px-3.5 py-1.5 text-right text-white">
          <div className="text-[11px] opacity-90">ยอดชำระ (30 วัน)</div>
          <div className="text-lg font-extrabold leading-tight">
            ฿{settings.monthly_price.toFixed(2)}
          </div>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-5 md:grid-cols-2">
        {/* QR Code Card */}
        <div className="flex flex-col items-center rounded-2xl border border-slate-200 bg-white p-4 text-center">
          <div className="rounded-xl bg-blue-900 px-4 py-1 text-xs font-bold tracking-wide text-white">
            THAI QR PAYMENT / พร้อมเพย์
          </div>

          <div className="my-3 flex h-48 w-48 items-center justify-center overflow-hidden rounded-xl border border-slate-100 bg-white p-2">
            {generatedQr ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={generatedQr}
                alt="PromptPay QR Code"
                className="h-full w-full object-contain"
              />
            ) : (
              <span className="text-xs text-slate-400">กำลังสร้าง QR...</span>
            )}
          </div>

          <div className="text-sm font-bold text-slate-900">
            {settings.account_name}
          </div>
          <div className="mt-0.5 text-xs text-slate-500">
            {settings.bank_name} • รหัสพร้อมเพย์: {settings.promptpay_id}
          </div>
          <div className="mt-2 rounded-lg bg-amber-50 px-3 py-1.5 text-[11px] font-medium text-amber-800">
            หลังโอนแล้ว แนบรูปสลิปด้านขวา Admin จะตรวจสอบและกดอนุมัติให้หมุดขึ้นแผนที่ทันที
          </div>
        </div>

        {/* Slip Upload Card */}
        <div className="flex flex-col justify-between rounded-2xl border border-dashed border-slate-300 bg-white p-4">
          <div>
            <div className="text-sm font-bold text-slate-800">
              หลักฐานการโอนเงิน (สลิปธนาคาร) <span className="text-rose-600">*</span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              รองรับไฟล์รูปภาพ JPG, PNG จากแอปธนาคาร
            </p>
          </div>

          {slipPreview ? (
            <div className="relative my-3 flex flex-col items-center">
              <div className="relative h-48 w-40 overflow-hidden rounded-xl border border-emerald-300 shadow-sm">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={slipPreview}
                  alt="ตัวอย่างสลิป"
                  className="h-full w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => onSelectSlip(null)}
                  className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-slate-900/80 text-white hover:bg-rose-600"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <span className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />
                แนบไฟล์สลิปเรียบร้อยแล้ว
              </span>
            </div>
          ) : (
            <label className="my-3 flex h-44 cursor-pointer flex-col items-center justify-center rounded-2xl bg-slate-50 px-4 text-center transition hover:bg-emerald-50/70">
              <UploadCloud className="h-9 w-9 text-emerald-600" />
              <span className="mt-2 text-xs font-bold text-slate-800">
                คลิกเพื่อเลือกรูปสลิปโอนเงิน
              </span>
              <span className="mt-1 text-[11px] text-slate-400">
                ตรวจสอบยอดเงิน ฿{settings.monthly_price.toFixed(2)} ให้ตรงก่อนส่ง
              </span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0] || null;
                  onSelectSlip(f);
                }}
              />
            </label>
          )}

          <div className="text-[11px] text-slate-400">
            * เริ่มนับอายุ 30 วันเต็มตั้งแต่วินาทีที่ Admin กดอนุมัติสลิป
          </div>
        </div>
      </div>
    </div>
  );
}
