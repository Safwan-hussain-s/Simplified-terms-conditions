$ErrorActionPreference = "Stop"

Add-Type -AssemblyName System.Drawing

$root = Split-Path -Parent $PSScriptRoot
$iconsDir = Join-Path $root "icons"

if (-not (Test-Path $iconsDir)) {
    New-Item -ItemType Directory -Path $iconsDir | Out-Null
}

function New-Icon {
    param(
        [int]$Size,
        [string]$OutputPath
    )

    $bitmap = New-Object System.Drawing.Bitmap $Size, $Size
    $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
    $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $graphics.Clear([System.Drawing.Color]::Transparent)

    $backgroundRect = New-Object System.Drawing.RectangleF (0, 0, $Size, $Size)
    $radius = [single]($Size * 0.24)
    $path = New-Object System.Drawing.Drawing2D.GraphicsPath
    $diameter = $radius * 2
    $path.AddArc(0, 0, $diameter, $diameter, 180, 90)
    $path.AddArc($Size - $diameter, 0, $diameter, $diameter, 270, 90)
    $path.AddArc($Size - $diameter, $Size - $diameter, $diameter, $diameter, 0, 90)
    $path.AddArc(0, $Size - $diameter, $diameter, $diameter, 90, 90)
    $path.CloseFigure()

    $gradient = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
        (New-Object System.Drawing.PointF 0, 0),
        (New-Object System.Drawing.PointF $Size, $Size),
        ([System.Drawing.Color]::FromArgb(24, 49, 79)),
        ([System.Drawing.Color]::FromArgb(15, 118, 110))
    )
    $blend = New-Object System.Drawing.Drawing2D.ColorBlend
    $blend.Colors = @(
        [System.Drawing.Color]::FromArgb(24, 49, 79),
        [System.Drawing.Color]::FromArgb(15, 118, 110),
        [System.Drawing.Color]::FromArgb(212, 167, 63)
    )
    $blend.Positions = @(0.0, 0.62, 1.0)
    $gradient.InterpolationColors = $blend
    $graphics.FillPath($gradient, $path)

    $documentBrush = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 248, 234))
    $foldBrush = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(238, 221, 183))
    $linePen = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(27, 49, 76), [single]($Size * 0.05))
    $linePen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
    $linePen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round

    $docX = [single]($Size * 0.29)
    $docY = [single]($Size * 0.18)
    $docW = [single]($Size * 0.44)
    $docH = [single]($Size * 0.56)
    $fold = [single]($Size * 0.12)

    $docPath = New-Object System.Drawing.Drawing2D.GraphicsPath
    $docPath.AddLine($docX, $docY, $docX + $docW - $fold, $docY)
    $docPath.AddLine($docX + $docW - $fold, $docY, $docX + $docW, $docY + $fold)
    $docPath.AddLine($docX + $docW, $docY + $fold, $docX + $docW, $docY + $docH)
    $docPath.AddLine($docX + $docW, $docY + $docH, $docX, $docY + $docH)
    $docPath.CloseFigure()
    $graphics.FillPath($documentBrush, $docPath)

    $foldPath = New-Object System.Drawing.Drawing2D.GraphicsPath
    $foldPath.AddPolygon(@(
        (New-Object System.Drawing.PointF ($docX + $docW - $fold), $docY),
        (New-Object System.Drawing.PointF ($docX + $docW - $fold), ($docY + $fold)),
        (New-Object System.Drawing.PointF ($docX + $docW), ($docY + $fold))
    ))
    $graphics.FillPath($foldBrush, $foldPath)

    $graphics.DrawLine($linePen, $docX + ($Size * 0.08), $docY + ($Size * 0.16), $docX + ($Size * 0.31), $docY + ($Size * 0.16))
    $graphics.DrawLine($linePen, $docX + ($Size * 0.08), $docY + ($Size * 0.25), $docX + ($Size * 0.23), $docY + ($Size * 0.25))
    $graphics.DrawLine($linePen, $docX + ($Size * 0.08), $docY + ($Size * 0.34), $docX + ($Size * 0.19), $docY + ($Size * 0.34))

    $goldBrush = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(212, 167, 63))
    $innerBrush = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 248, 234))
    $lensX = [single]($Size * 0.63)
    $lensY = [single]($Size * 0.60)
    $lensSize = [single]($Size * 0.20)

    $graphics.FillEllipse($goldBrush, $lensX, $lensY, $lensSize, $lensSize)
    $graphics.FillEllipse($innerBrush, $lensX + ($lensSize * 0.22), $lensY + ($lensSize * 0.22), $lensSize * 0.56, $lensSize * 0.56)

    $handlePen = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(212, 167, 63), [single]($Size * 0.06))
    $handlePen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
    $handlePen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
    $graphics.DrawLine($handlePen, $lensX + ($lensSize * 0.68), $lensY + ($lensSize * 0.68), $lensX + ($lensSize * 1.18), $lensY + ($lensSize * 1.18))

    $bitmap.Save($OutputPath, [System.Drawing.Imaging.ImageFormat]::Png)

    $handlePen.Dispose()
    $innerBrush.Dispose()
    $goldBrush.Dispose()
    $linePen.Dispose()
    $foldBrush.Dispose()
    $documentBrush.Dispose()
    $gradient.Dispose()
    $path.Dispose()
    $docPath.Dispose()
    $foldPath.Dispose()
    $graphics.Dispose()
    $bitmap.Dispose()
}

$sizes = @(16, 32, 48, 128)
foreach ($size in $sizes) {
    $output = Join-Path $iconsDir ("icon-{0}.png" -f $size)
    New-Icon -Size $size -OutputPath $output
}
