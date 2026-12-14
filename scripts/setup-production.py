"""Configure the existing GitHub Production environment without deploying."""
import getpass
import json
import subprocess
import sys
from urllib.error import URLError
from urllib.request import HTTPRedirectHandler, Request, build_opener

REPO = "mdSoyab783/ConnectHub"
TARGET = ["--repo", REPO, "--env", "Production"]


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


class SetupError(Exception):
    pass


def read_api(url, token):
    request = Request(url, headers={"Authorization": "Bearer " + token,
                                    "Accept": "application/json"})
    with build_opener(NoRedirect).open(request, timeout=25) as response:
        return json.load(response)


def find_settings(vercel, render):
    project = read_api("https://api.vercel.com/v9/projects/connect-hub?slug=maddy-3ad1", vercel)
    if (str(project.get("link", {}).get("repoId")) != "1301390903"
            or project.get("rootDirectory") != "client"):
        raise SetupError("Check the Vercel repository link and client root directory.")
    services = read_api("https://api.render.com/v1/services?limit=100", render)
    matches = [entry["service"] for entry in services
               if entry["service"].get("serviceDetails", {}).get("url")
               == "https://connecthub-ad1z.onrender.com"]
    if len(matches) != 1 or matches[0].get("branch") != "main":
        raise SetupError("Expected the ConnectHub Render service on main.")
    service = matches[0]
    if service.get("autoDeployTrigger", "off" if service.get("autoDeploy") == "no" else "commit") != "off":
        raise SetupError("Turn Render Auto-Deploy Off before configuring deployment.")
    return {"VERCEL_TEAM_ID": project["accountId"], "VERCEL_PROJECT_ID": project["id"],
            "RENDER_SERVICE_ID": service["id"]}


def main():
    if not sys.stdin.isatty():
        raise SetupError("Run in an interactive terminal.")
    owner = subprocess.check_output(["gh", "api", "user", "--jq", ".id"], text=True)
    if owner.strip() != "237864401":
        raise SetupError("Sign into GitHub CLI as mdSoyab783.")
    vercel = getpass.getpass("Vercel token (hidden): ").strip()
    render = getpass.getpass("Render API key (hidden): ").strip()
    if not vercel or not render:
        raise SetupError("Both tokens are required.")
    settings = find_settings(vercel, render)
    if not all(settings.values()):
        raise SetupError("Incomplete host settings.")
    print("Verified connect-hub and connecthub-ad1z. No deployment will run.")
    if input("Set or replace five Production settings in " + REPO + "? [y/N] ").lower() != "y":
        return
    for name, value in settings.items():
        subprocess.run(["gh", "variable", "set", name, *TARGET, "--body", value], check=True)
    for name, value in [("VERCEL_TOKEN", vercel), ("RENDER_API_KEY", render)]:
        subprocess.run(["gh", "secret", "set", name, *TARGET], input=value, text=True, check=True)
    print("Configured Production. No workflow was started.")


if __name__ == "__main__":
    try:
        main()
    except SetupError as error:
        sys.exit(str(error))
    except (URLError, KeyError, OSError, subprocess.CalledProcessError, ValueError):
        sys.exit("Setup stopped. Check host access and GitHub settings before retrying.")
