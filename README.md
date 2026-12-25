# cloudrill

A trainer that teaches cloud engineering by making you use it. Find the bad line in a config, work an outage against the clock, then get asked again days later to see if it stuck.

**[Try it in your browser](https://jeremenode.github.io/cloudrill/)**. No account needed.

![An outage drill: a $14,212 AWS bill caused by a leaked access key, with clues to check and fixes to try](docs/leaked-key.png)

## What's in it

- **18 find-the-mistake drills** in Terraform, Docker, Kubernetes, IAM, GitHub Actions and more. Six are cloud security mistakes: a database open to the internet, a wildcard IAM policy, a password baked into an image, a deploy that runs before review, a private subnet with a public route, and an S3 bucket that can still be made public.
- **12 outages to investigate.** Every check and every wrong fix costs minutes. In one, an AWS access key has leaked. You use CloudTrail to find who used it and what else it created, then shut it off in the right order.
- **271 terms**, each explained in plain words first and technically second. Spaced repetition decides when you see them again.

## Why I made it

I study clinical research and I'm teaching myself cloud engineering. I learn by taking something that looks complex and finding the simple idea behind it, so that's how every term here starts.

## How it was built

I built this with Claude. The idea, the teaching method, and the choice of terms, drills and outages are mine. I tested it and sent back fixes. Claude wrote the code.

## What this public version leaves out

My own version runs inside Claude. It adds an AI teacher, an AI interviewer that marks your answers, and progress that syncs between devices. Here you mark your own interview answers, your progress stays in your browser, and the TikTok add-on can't be downloaded.

## Run it yourself

It's plain HTML, CSS and JavaScript with no build step.

```bash
git clone https://github.com/JeremeNode/cloudrill.git
cd cloudrill
python3 -m http.server 8000
```

Then open http://localhost:8000.
