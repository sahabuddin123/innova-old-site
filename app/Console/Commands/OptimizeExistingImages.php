<?php

namespace App\Console\Commands;

use App\Services\ImageOptimizerService;
use Illuminate\Console\Command;
use RecursiveDirectoryIterator;
use RecursiveIteratorIterator;

class OptimizeExistingImages extends Command
{
    protected $signature = 'images:optimize
                            {--dry-run : Show potential savings without modifying files}
                            {--max-width=1920 : Maximum width/height in pixels}
                            {--quality=80 : JPEG/WebP quality (1-100)}
                            {--min-kb=50 : Skip files smaller than this size in KB}';

    protected $description = 'Optimize existing images in storage/app/public while preserving quality and stripping metadata';

    public function handle(ImageOptimizerService $optimizer): int
    {
        @ini_set('memory_limit', '1024M');
        $root = storage_path('app/public');
        if (!is_dir($root)) {
            $this->error("Directory not found: {$root}");
            return self::FAILURE;
        }

        $dryRun = (bool) $this->option('dry-run');
        $maxWidth = max(320, (int) $this->option('max-width'));
        $quality = max(40, min(95, (int) $this->option('quality')));
        $minBytes = max(0, (int) $this->option('min-kb')) * 1024;

        $it = new RecursiveIteratorIterator(
            new RecursiveDirectoryIterator($root, RecursiveDirectoryIterator::SKIP_DOTS)
        );

        $scanned = 0;
        $optimizedCount = 0;
        $totalSaved = 0;

        foreach ($it as $file) {
            if (!$file->isFile() || $file->isLink()) {
                continue;
            }
            $path = $file->getPathname();
            if (stripos($path, DIRECTORY_SEPARATOR . 'fonts' . DIRECTORY_SEPARATOR) !== false) {
                continue;
            }
            $ext = strtolower($file->getExtension());
            if (!in_array($ext, ['jpg', 'jpeg', 'png', 'webp'], true)) {
                continue;
            }
            if ($file->getSize() < $minBytes) {
                continue;
            }

            $scanned++;
            if ($dryRun) {
                continue;
            }

            try {
                $res = $optimizer->optimizeFileInPlace($path, $maxWidth, $quality);
                if ($res && $res['saved'] > 0) {
                    $optimizedCount++;
                    $totalSaved += $res['saved'];
                }
            } catch (\Throwable $e) {
                $this->warn("Skipped {$path}: " . $e->getMessage());
            }
        }

        $savedMb = round($totalSaved / 1024 / 1024, 2);
        $this->info("Scanned: {$scanned} images | Optimized: {$optimizedCount} | Space saved: {$savedMb} MB");

        return self::SUCCESS;
    }
}
