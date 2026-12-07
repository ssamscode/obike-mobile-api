<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Password;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class PasswordResetLinkController extends Controller
{
    public function create(Request $request): Response
    {
        return Inertia::render('Auth/ForgotPassword', [
            'prefillEmail' => (string) $request->query('email', ''),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email'],
        ], [
            'email.required' => 'Alamat email wajib diisi.',
            'email.email' => 'Format alamat email tidak valid.',
        ]);

        $user = User::where('email', $validated['email'])->first();

        if (! $user) {
            throw ValidationException::withMessages([
                'email' => 'Kami tidak dapat menemukan akun dengan alamat email tersebut.',
            ]);
        }

        $token = Password::broker()->createToken($user);
        $user->sendPasswordResetNotification($token);

        $redirect = back()->with(
            'success',
            'Tautan pengaturan ulang kata sandi telah dikirim ke email Anda.'
        );

        // Local development / testing convenience when SMTP is not configured
        if (in_array(config('mail.default'), ['log', 'array'], true)) {
            $redirect->with(
                'reset_link_preview',
                route('password.reset', [
                    'token' => $token,
                    'email' => $user->email,
                ])
            );
        }

        return $redirect;
    }
}
