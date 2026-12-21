<?php

namespace App\Console\Commands;

use App\Services\Finance\BankLoanService;
use Carbon\Carbon;
use Illuminate\Console\Command;

class GenerateLoanInstallments extends Command
{
    protected $signature = 'loans:generate-installments
                            {--date= : Reference date (YYYY-MM-DD, defaults to today Asia/Dhaka)}
                            {--loan= : Restrict generation to a specific bank_loan_id}
                            {--force : Bypass the 7-day pre-month-end window check}';

    protected $description = 'Auto-generate monthly bank loan installments (Pending Approval) in the last week of each month';

    public function handle(BankLoanService $service): int
    {
        $dateOpt = $this->option('date');
        $asOf = $dateOpt ? Carbon::parse((string) $dateOpt, 'Asia/Dhaka') : now('Asia/Dhaka');
        $force = (bool) $this->option('force');
        $loanId = $this->option('loan') ? (int) $this->option('loan') : null;

        $res = $service->generateMonthlyInstallments($asOf, $force, $loanId);

        $this->info($res['message']);
        $this->line(sprintf(
            'Month: %s | Due Date: %s | Window Starts: %s | Generated: %d | Skipped: %d | Settled Skipped: %d',
            $res['billing_month'],
            $res['due_date'],
            $res['window_start'],
            $res['generated'],
            $res['skipped'],
            $res['settled_skipped']
        ));

        return self::SUCCESS;
    }
}
