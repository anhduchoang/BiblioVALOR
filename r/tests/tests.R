library(bibliovalor)

dir <- app_dir()
stopifnot(file.exists(file.path(dir, "index.html")))
stopifnot(file.exists(file.path(dir, "src", "ui", "app.js")))
stopifnot(file.exists(file.path(dir, "docs", "guide", "index.md")))

# The server starts on a free port and stops again.
srv <- run_app(launch.browser = FALSE, block = FALSE)
stopifnot(grepl("^http://127\\.0\\.0\\.1:[0-9]+/$", attr(srv, "url")))
stop_app(srv)

# A bad port is refused.
stopifnot(inherits(try(run_app(port = 70000, launch.browser = FALSE, block = FALSE), silent = TRUE), "try-error"))

# The gzip-only open sample is answered with a Content-Encoding header.
res <- bibliovalor:::serve_gzipped(dir, "/samples/learning-styles/learning-styles-openalex.json")
stopifnot(res$status == 200L, identical(res$headers[["Content-Encoding"]], "gzip"))
stopifnot(bibliovalor:::serve_gzipped(dir, "/../DESCRIPTION")$status == 404L)
stopifnot(bibliovalor:::serve_gzipped(dir, "/no-such-file.json")$status == 404L)
