#' Folder of the bundled application
#'
#' Returns the folder that holds the 'BiblioVALOR' application files
#' (`index.html`, the 'JavaScript' modules, the user guide and the sample
#' data) inside the installed package.
#'
#' @return A path to a folder, as a character string.
#' @export
#' @examples
#' app_dir()
#' file.exists(file.path(app_dir(), "index.html"))
app_dir <- function() {
  path <- system.file("app", package = "bibliovalor")
  if (!nzchar(path) || !file.exists(file.path(path, "index.html"))) {
    stop("The application files were not found in the installed package.", call. = FALSE)
  }
  path
}

#' Run the BiblioVALOR application on this computer
#'
#' Starts a small web server that serves the bundled application on
#' `host` (by default `127.0.0.1`, which only this computer can reach) and
#' opens it in the web browser. Browsers do not load 'JavaScript' modules
#' from `file://` addresses, which is why a local server is needed. The
#' server only reads the package's own files; the analyses run in the
#' browser, and uploaded exports stay there.
#'
#' In an interactive R session the server runs in the background, so the R
#' console stays free; stop it with [stop_app()]. Outside an interactive
#' session (for example with `Rscript`), `block = TRUE` keeps R serving the
#' application until it is interrupted.
#'
#' @param port Port number. `NULL` (the default) picks a free port.
#' @param host Address to listen on. Keep the default `"127.0.0.1"` unless
#'   other computers on your network should reach the application.
#' @param launch.browser Whether to open the application in the default web
#'   browser. Defaults to `TRUE` in an interactive session.
#' @param block Whether to keep R busy serving the application until it is
#'   interrupted. Defaults to `TRUE` outside an interactive session.
#' @return Invisibly, the server object, which [stop_app()] accepts. Its
#'   address is stored in its `"url"` attribute.
#' @seealso [stop_app()], [app_dir()]
#' @export
#' @examples
#' if (interactive()) {
#'   srv <- run_app()
#'   # ... work in the browser ...
#'   stop_app(srv)
#' }
run_app <- function(port = NULL, host = "127.0.0.1",
                    launch.browser = interactive(), block = !interactive()) {
  dir <- app_dir()
  if (is.null(port)) port <- httpuv::randomPort(host = host)
  port <- as.integer(port)
  if (is.na(port) || port < 0L || port > 65535L) {
    stop("`port` must be a whole number from 0 to 65535.", call. = FALSE)
  }
  app <- list(
    # Files that exist are served by httpuv's static file handler (below).
    # Anything else reaches this function: the large open sample is shipped
    # gzip-compressed to keep the package small, so a request for
    # "x.json" is answered with "x.json.gz" and a Content-Encoding header,
    # which the browser unpacks by itself.
    call = function(req) serve_gzipped(dir, req$PATH_INFO),
    staticPaths = list("/" = httpuv::staticPath(dir, indexhtml = TRUE, fallthrough = TRUE)),
    staticPathOptions = httpuv::staticPathOptions(headers = list("Cache-Control" = "no-cache"))
  )
  server <- httpuv::startServer(host, port, app)
  shown <- if (host %in% c("0.0.0.0", "::")) "localhost" else host
  url <- sprintf("http://%s:%d/", shown, port)
  attr(server, "url") <- url
  message("BiblioVALOR is running at ", url)
  if (isTRUE(launch.browser)) utils::browseURL(url)
  if (isTRUE(block)) {
    message("Press Ctrl+C (or Esc) to stop.")
    on.exit(stop_app(server), add = TRUE)
    repeat httpuv::service(100)
  } else {
    message("Stop it with stop_app().")
  }
  invisible(server)
}

#' Stop the BiblioVALOR application
#'
#' Stops a server started by [run_app()]. Without an argument, it stops all
#' servers started with 'httpuv' in this R session.
#'
#' @param server A server object returned by [run_app()], or `NULL`.
#' @return `NULL`, invisibly.
#' @export
#' @examples
#' if (interactive()) {
#'   srv <- run_app(launch.browser = FALSE)
#'   stop_app(srv)
#' }
stop_app <- function(server = NULL) {
  if (is.null(server)) httpuv::stopAllServers() else server$stop()
  invisible(NULL)
}

# Answer a request for a file that is shipped only in gzip form.
# `path` is the request path; files outside `dir` are never served.
serve_gzipped <- function(dir, path) {
  not_found <- list(status = 404L, headers = list("Content-Type" = "text/plain"), body = "Not found")
  path <- utils::URLdecode(sub("[?#].*$", "", path))
  if (grepl("..", path, fixed = TRUE) || !grepl("^/[A-Za-z0-9._/-]+$", path)) return(not_found)
  gz <- file.path(dir, paste0(substring(path, 2L), ".gz"))
  if (!file.exists(gz)) return(not_found)
  type <- switch(tools::file_ext(path),
                 json = "application/json", csv = "text/csv", txt = "text/plain",
                 "application/octet-stream")
  list(status = 200L,
       headers = list("Content-Type" = type, "Content-Encoding" = "gzip",
                      "Cache-Control" = "no-cache"),
       body = readBin(gz, "raw", file.size(gz)))
}
