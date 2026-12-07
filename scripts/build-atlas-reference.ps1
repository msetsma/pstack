# Rebuild the offline reader after updating the pinned documentation.
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$pages = [ordered]@{}
$sources = @(
    Get-ChildItem "$root/upstream/pstack" -Recurse -File -Filter '*.md'
    Get-Item "$root/adapters/codex.md", "$root/README.md", "$root/docs/PLAN.md", "$root/docs/FEATURES.md", "$root/docs/commands.md", "$root/docs/research/t3-code.md", "$root/plugins/README.md"
)
foreach ($file in $sources | Sort-Object FullName) {
    $key = [IO.Path]::GetRelativePath($root, $file.FullName).Replace('\', '/')
    $markdown = [IO.File]::ReadAllText($file.FullName) -replace '(?s)\A---\r?\n.*?\r?\n---\r?\n', ''
    # Upstream uses <title> as a filename placeholder in prose. Browsers consume
    # the rest of the document as title text if the placeholder becomes an element.
    $markdown = $markdown.Replace('**principle-<title>**', '**principle-&lt;title&gt;**')
    $pages[$key] = (ConvertFrom-Markdown -InputObject $markdown).Html.Replace("`r`n", "`n")
}
$data = $pages | ConvertTo-Json -Depth 2
[IO.File]::WriteAllText("$root/docs/diagrams/assets/reference-data.js", "const referencePages = " + $data.Replace("`r`n", "`n") + ";`n")
