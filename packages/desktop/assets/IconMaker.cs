using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;

// Scales icon-source.png into the icon sizes and writes a STANDARD BMP-in-ICO
// (BITMAPINFOHEADER + 32bpp BGRA + AND mask) — the legacy format every Windows API
// (LoadIcon / CEF / shell / GDI+) accepts. PNG-in-ICO is not universally readable, which
// is why deno/CEF ignored the previous icon. Also emits per-size PNGs (for macOS/linux).
internal static class IconMaker
{
    private static void Main(string[] args)
    {
        string root = args.Length > 0 ? args[0] : ".";
        int[] sizes = { 256, 128, 64, 48, 32, 16 };

        var raw = new Bitmap(Path.Combine(root, "icon-source.png"));
        string iconsDir = Path.Combine(root, "icons");
        Directory.CreateDirectory(iconsDir);

        var bmps = new List<Bitmap>();
        foreach (int s in sizes)
        {
            var bmp = new Bitmap(s, s, PixelFormat.Format32bppArgb);
            using (var g = Graphics.FromImage(bmp))
            {
                g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                g.PixelOffsetMode = PixelOffsetMode.HighQuality;
                g.DrawImage(raw, new Rectangle(0, 0, s, s));
            }
            bmp.Save(Path.Combine(iconsDir, "icon-" + s + ".png"), ImageFormat.Png);
            bmps.Add(bmp);
        }

        WriteIco(Path.Combine(root, "icon.ico"), bmps);
        foreach (var b in bmps) b.Dispose();
        raw.Dispose();
        Console.WriteLine("done: BMP-in-ICO + PNGs for sizes " + string.Join(",", sizes));
    }

    private static void WriteIco(string path, List<Bitmap> bmps)
    {
        var dibs = new List<byte[]>();
        foreach (var b in bmps) dibs.Add(DibForIco(b));

        var fs = new FileStream(path, FileMode.Create);
        var bw = new BinaryWriter(fs);
        bw.Write((ushort)0); bw.Write((ushort)1); bw.Write((ushort)bmps.Count); // ICONDIR
        int offset = 6 + 16 * bmps.Count;
        for (int i = 0; i < bmps.Count; i++)
        {
            int s = bmps[i].Width; byte dim = (byte)(s >= 256 ? 0 : s);
            bw.Write(dim); bw.Write(dim);       // width, height
            bw.Write((byte)0); bw.Write((byte)0); // colors, reserved
            bw.Write((ushort)1); bw.Write((ushort)32); // planes, bitcount
            bw.Write((uint)dibs[i].Length); bw.Write((uint)offset);
            offset += dibs[i].Length;
        }
        foreach (var d in dibs) bw.Write(d);
        bw.Flush();
        fs.Close();
    }

    // One ICO image entry as a DIB: BITMAPINFOHEADER (height doubled for the AND mask),
    // 32bpp BGRA color rows bottom-up, then a 1bpp all-zero AND mask.
    private static byte[] DibForIco(Bitmap bmp)
    {
        int s = bmp.Width;
        var data = bmp.LockBits(new Rectangle(0, 0, s, s), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
        byte[] buf = new byte[data.Stride * s];
        Marshal.Copy(data.Scan0, buf, 0, buf.Length);
        bmp.UnlockBits(data);

        var ms = new MemoryStream();
        var bw = new BinaryWriter(ms);
        bw.Write(40);            // biSize
        bw.Write(s);             // biWidth
        bw.Write(s * 2);         // biHeight (color + mask)
        bw.Write((ushort)1);     // biPlanes
        bw.Write((ushort)32);    // biBitCount
        bw.Write(0);             // biCompression BI_RGB
        bw.Write(0);             // biSizeImage
        bw.Write(0); bw.Write(0); bw.Write(0); bw.Write(0); // ppm x/y, clrUsed, clrImportant

        for (int y = s - 1; y >= 0; y--) bw.Write(buf, y * data.Stride, s * 4); // BGRA bottom-up

        int maskRow = ((s + 31) / 32) * 4; // 1bpp row padded to 4 bytes
        bw.Write(new byte[maskRow * s]);   // all-zero AND mask (fully opaque)
        bw.Flush();
        return ms.ToArray();
    }
}
