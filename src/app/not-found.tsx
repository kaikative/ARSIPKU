import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-6 text-foreground">
      <Card className="w-full max-w-md text-center">
        <CardHeader>
          <CardTitle className="text-lg">Halaman Tidak Ditemukan</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Halaman yang Anda buka tidak tersedia atau sudah dipindahkan.
          </p>
          <Button render={<Link href="/" />} className="min-h-[44px] px-5">
            Kembali ke Ringkasan
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
