<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class MonthlyFinanceSummaryMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public array $summary)
    {
    }

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: "Call Force AI — Monthly Finance Summary ({$this->summary['period']})",
        );
    }

    public function content(): Content
    {
        return new Content(
            htmlString: $this->buildHtml(),
        );
    }

    private function buildHtml(): string
    {
        $s = $this->summary;

        return <<<HTML
        <h2>Call Force AI — Monthly Finance Summary ({$s['period']})</h2>
        <p>Total Calls: <strong>{$s['total_calls']}</strong></p>
        <p>Total Revenue: <strong>\${$s['total_revenue']}</strong></p>
        <p>Total Cost: <strong>\${$s['total_cost']}</strong></p>
        <p>Net Profit: <strong>\${$s['total_profit']}</strong></p>
        HTML;
    }
}
