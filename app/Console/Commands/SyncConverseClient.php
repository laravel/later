<?php

namespace App\Console\Commands;

use Composer\InstalledVersions;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Process;
use Illuminate\Support\Str;

#[Signature('converse-client:sync {--repo= : The path to the Converse repository}')]
#[Description('Rebuild the Converse chat client from the installed Converse commit')]
class SyncConverseClient extends Command
{
    /**
     * The JS packages in the Converse repository that the app installs as tarballs.
     *
     * @var list<string>
     */
    protected array $packages = ['converse', 'react'];

    /**
     * Execute the console command.
     */
    public function handle(): int
    {
        $repository = $this->option('repo') ?? dirname(base_path()).'/converse';

        if (! File::isDirectory("{$repository}/.git")) {
            $this->components->warn("Skipped: no Converse repository at [{$repository}].");

            return self::SUCCESS;
        }

        $reference = InstalledVersions::getReference('laravel/converse');

        if ($reference === null) {
            $this->components->error('Could not find which Converse commit is installed.');

            return self::FAILURE;
        }

        $worktree = storage_path('framework/converse-'.Str::random(8));

        Process::path($repository)->run(['git', 'fetch', '--quiet', 'origin'])->throw();
        Process::path($repository)->run(['git', 'worktree', 'add', '--detach', $worktree, $reference])->throw();

        try {
            Process::path($worktree)->timeout(600)->run(['pnpm', 'install', '--frozen-lockfile'])->throw();

            foreach ($this->packages as $package) {
                Process::path("{$worktree}/packages/{$package}")->timeout(600)->run(['pnpm', 'run', 'build'])->throw();
                Process::path("{$worktree}/packages/{$package}")->run(['pnpm', 'pack', '--pack-destination', base_path('packages')])->throw();
            }
        } finally {
            Process::path($repository)->run(['git', 'worktree', 'remove', '--force', $worktree]);
        }

        Process::path(base_path())->timeout(600)->run([
            'npm', 'install',
            '@laravel/converse@file:packages/laravel-converse-0.1.0.tgz',
            '@laravel/converse-react@file:packages/laravel-converse-react-0.1.0.tgz',
        ])->throw();

        $this->components->info('Rebuilt the Converse client from ['.Str::limit($reference, 7, '').'].');

        return self::SUCCESS;
    }
}
