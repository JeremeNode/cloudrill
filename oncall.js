// On call: twelve outages to investigate. Every look and every fix costs minutes.
//   page   the alert            rate  dollars lost a minute     bad   share of dots that start orange
//   map    the parts that could be at fault; cause is the one that is
//   looks  q the question, cmd how you’d ask it, min what it costs, out what comes back, say the same in plain words,
//          fine / odd the parts it clears or points at, key it’s on a senior’s path
//   fixes  t, min, after what happens, ok it works, slow it works but late, risky it works but shouldn’t ship, bad the new share of orange dots
{
const CALLS=[
{id:"bad-deploy",name:"Checkout is failing",at:"Tuesday 14:06",page:"checkout: 42% of requests return 500. Normal is 0.1%.",rate:380,bad:.42,par:6,
 map:["Load balancer","Checkout app","Database","Payment company"],cause:"Checkout app",
 looks:[
  {q:"What changed in the last hour?",cmd:"kubectl rollout history deployment/checkout",min:1,key:1,odd:"Checkout app",out:"REVISION  CHANGE-CAUSE\n41        release 2.13, yesterday 10:20\n42        release 2.14, today 14:01",say:"Version 2.14 went live at 14:01, five minutes before the alarm."},
  {q:"What do the app’s logs say?",cmd:"kubectl logs deployment/checkout --tail=3",min:2,key:1,odd:"Checkout app",out:"14:06:11 ERROR release=2.14\nTypeError: Cannot read properties of undefined\n  (reading 'currency') at formatPrice, cart.js:88",say:"The new code crashes when a cart has no currency set. That’s a bug in the code, not a broken machine."},
  {q:"Are the servers overloaded?",cmd:"kubectl top pods -l app=checkout",min:2,out:"CPU 31% of limit   memory 44% of limit   6 pods",say:"They’re hardly working. More of them won’t help."},
  {q:"Is the database struggling?",cmd:"RDS console: connections, slowest query",min:2,fine:"Database",out:"connections    40 of 500\nslowest query  12 ms",say:"The database is fine."},
  {q:"Is the payment company down?",cmd:"open their status page",min:2,fine:"Payment company",out:"Payments API: operational",say:"It isn’t them this time."},
  {q:"Is the load balancer sending traffic?",cmd:"aws elbv2 describe-target-health",min:2,fine:"Load balancer",out:"healthy targets: 6 of 6",say:"All six copies pass their health check. It only asks \"are you running?\", so it misses this bug."}],
 fixes:[
  {t:"Roll back to version 2.13",cmd:"kubectl rollout undo deployment/checkout",min:3,ok:1,after:"The old version is back. Errors fall to 0.1% within a minute."},
  {t:"Restart the app",cmd:"kubectl rollout restart deployment/checkout",min:3,after:"Same code, same crash. A restart clears a stuck program. It can’t fix a bug."},
  {t:"Double the number of servers",min:5,after:"Now twelve copies of the same bug are running. Still 42%."},
  {t:"Fix the bug and ship version 2.15",min:35,ok:1,slow:1,after:"It works, but customers waited half an hour longer than they had to. Roll back first, fix the bug after."}],
 front:"A regression in release 2.14 threw an unhandled TypeError in the request path.",back:"New code crashed on carts with no currency.",
 senior:["Ask what changed. Most outages start with a change.","Check that the time and the error both fit that change.","Roll back first. Hunt the bug later, with customers safe."],
 again:["Send new versions to 5% of customers first, and stop if errors rise.","Add a test for a cart with no currency."],
 line:"Errors jumped five minutes after a release, so I’d confirm in the logs that the new version was the cause, roll back straight away, and debug it once customers were safe.",
 terms:["canary-release","health-check","logs","mttr","rolling-release"]},

{id:"slow-query",name:"The site crawls, then times out",at:"Wednesday 19:32",page:"shop: 28% of pages return 504. The slowest take 31 seconds.",rate:290,bad:.28,par:8,
 map:["Load balancer","App servers","Network","Database"],cause:"Database",
 looks:[
  {q:"What changed recently?",cmd:"git log --since=yesterday --oneline",min:1,key:1,out:"8c41e0a  release 5.2: new page, \"Find my order\" by email",say:"Yesterday’s release added a page that looks orders up by email."},
  {q:"Are the app servers busy?",cmd:"CloudWatch: CPU, memory, healthy hosts",min:2,fine:"App servers",out:"CPU 18%   memory 40%   healthy 8 of 8",say:"They’re mostly sitting there, waiting for something else to answer."},
  {q:"Is the database busy?",cmd:"CloudWatch: RDS CPU, connections",min:2,key:1,odd:"Database",out:"CPU          98%\nconnections  480 of 500",say:"The database is flat out, and almost every line into it is taken."},
  {q:"Which query is slow?",cmd:"SELECT calls, mean_exec_time, query FROM pg_stat_statements ORDER BY total_exec_time DESC LIMIT 1;",min:3,key:1,odd:"Database",out:"calls  mean_ms  query\n9214   8240     SELECT * FROM orders WHERE email = $1",say:"One question takes 8 seconds every time, and the shop keeps asking it: which orders belong to this email?"},
  {q:"How does the database answer it?",cmd:"EXPLAIN ANALYZE SELECT * FROM orders WHERE email = 'sam@example.com';",min:2,odd:"Database",out:"Seq Scan on orders (actual time=0.03..8239.71 rows=3)\n  Rows Removed by Filter: 41002117",say:"It read 41 million orders one by one to find 3. Nothing tells it where to look."},
  {q:"Is the network slow?",cmd:"ping -c 20 db.internal",min:2,fine:"Network",out:"0% packet loss, average 0.4 ms",say:"The network is fine."}],
 fixes:[
  {t:"Switch off the new \"Find my order\" page",min:2,ok:1,after:"The slow question stops. The database drops to 20% and pages load again. Now you can add the index without anyone waiting."},
  {t:"Add an index on email",cmd:"CREATE INDEX CONCURRENTLY ON orders (email);",min:8,ok:1,after:"The question drops from 8 seconds to about 2 milliseconds. Pages load again."},
  {t:"Add more app servers",min:5,bad:.4,after:"Every new server opens more lines to a database that’s already full. Errors climb to 40%."},
  {t:"Restart the database",min:6,after:"Everyone is cut off for a few minutes. Then the same slow question fills it right up again."},
  {t:"Move to a database twice the size",min:15,bad:.12,after:"Twice the price, and errors only fall to 12%. It still reads 41 million rows each time."}],
 front:"A sequential scan on an unindexed column saturated the primary’s CPU and used up the connection pool.",back:"The database had no shortcut for \"find by email\", so it read everything, every time.",
 senior:["Follow the waiting. The apps wait on the database, so look there.","Find the one question that eats the time.","Stop the bleeding first by switching the page off, then add the index."],
 again:["Check the query plan of any new search before it ships.","Put new pages behind a feature flag, so off is one click."],
 line:"A 504 means something behind the front door is slow. The app servers were idle and the database was at 98%, so I’d find the slowest query, switch off the feature that runs it, and then add the missing index.",
 terms:["index","err-504","connection-pool","feature-flag","p99-latency","vertical-scaling"]},

{id:"expired-cert",name:"Every browser says \"not secure\"",at:"Thursday 00:01 GMT",page:"shop.example.com: 100% of HTTPS checks fail. Started at 00:00 exactly.",rate:260,bad:.96,par:15,
 map:["DNS","Load balancer","App servers","Database"],cause:"Load balancer",
 looks:[
  {q:"What does the browser say?",cmd:"open the site",min:1,key:1,odd:"Load balancer",out:"Your connection is not private\nNET::ERR_CERT_DATE_INVALID",say:"The site’s ID card has the wrong dates on it."},
  {q:"When does the certificate end?",cmd:"openssl s_client -connect shop.example.com:443 | openssl x509 -noout -enddate",min:2,key:1,odd:"Load balancer",out:"notAfter=Jun  3 23:59:59 2026 GMT",say:"It ran out one second before midnight. The alarm came right after."},
  {q:"What changed today?",cmd:"check releases and CloudTrail",min:1,out:"no releases, no config changes",say:"Nobody touched anything. When something breaks at exactly midnight, think of something expiring."},
  {q:"Are the servers healthy?",cmd:"aws elbv2 describe-target-health",min:2,fine:"App servers",out:"healthy targets: 4 of 4",say:"The shop works. Browsers just refuse to open the door."},
  {q:"Does the name still lead to us?",cmd:"dig +short shop.example.com",min:1,fine:"DNS",out:"203.0.113.20",say:"Yes, that’s the right address."},
  {q:"Why didn’t it renew itself?",cmd:"aws acm describe-certificate",min:3,out:"Status: EXPIRED\nRenewalStatus: FAILED\nmissing DNS record: _x1f.shop.example.com",say:"AWS renews it for free, but only while a small proof record stays in your DNS. Someone tidied that record away."}],
 fixes:[
  {t:"Get a new certificate and attach it to the load balancer",cmd:"aws acm request-certificate --domain-name shop.example.com --validation-method DNS",min:12,ok:1,after:"AWS checks the DNS record, issues a new certificate, and the warnings stop."},
  {t:"Tell customers to click \"proceed anyway\"",min:2,after:"A few do. You’ve just taught them to ignore the warning that protects them from thieves. Most leave."},
  {t:"Switch the site to plain HTTP",min:4,after:"Now passwords travel where anyone on the same Wi-Fi can read them. Security makes you undo it."},
  {t:"Restart the load balancer",min:4,after:"There’s no restart button on an AWS load balancer. And the date would still be in the past."}],
 front:"The TLS certificate expired because automatic renewal failed its DNS validation.",back:"The website’s ID card ran out, and nobody was watching the date.",
 senior:["Notice the time. Exactly midnight with no change means something expired.","Confirm it with the certificate’s end date.","Issue a new one, then find out why it didn’t renew."],
 again:["Leave the proof record in DNS, so renewal is automatic.","Set an alarm for 30 days before any certificate ends."],
 line:"It broke at exactly midnight with no change, so I’d check the certificate’s end date first. Then I’d issue a new one, and fix the automatic renewal so it can’t happen again.",
 terms:["tls-the-s-in-https","port-443","dns","encryption-in-transit","load-balancer"]},

{id:"oom",name:"\"You may also like\" keeps vanishing",at:"Friday 11:18",page:"recommendations: CrashLoopBackOff, 14 restarts in 20 minutes.",rate:45,bad:.7,par:6,
 map:["Product page","Recommendations","Node","Database"],cause:"Recommendations",
 looks:[
  {q:"How are the pods doing?",cmd:"kubectl get pods",min:1,key:1,odd:"Recommendations",out:"NAME             READY  STATUS            RESTARTS\nrecs-6f9c-2xk7p  0/1    CrashLoopBackOff  14\nrecs-6f9c-9mwqz  0/1    CrashLoopBackOff  14",say:"Both copies start, die and start again. Kubernetes waits a bit longer each time."},
  {q:"Why did the last one die?",cmd:"kubectl describe pod recs-6f9c-2xk7p",min:2,key:1,odd:"Recommendations",out:"Last State:  Terminated\n  Reason:    OOMKilled\n  Exit Code: 137\nLimits:\n  memory:    256Mi",say:"It was killed for using more memory than its limit of 256 MB."},
  {q:"What did it say before it died?",cmd:"kubectl logs recs-6f9c-2xk7p --previous",min:2,out:"11:17:52 loading product model v9 (410 MB)",say:"It was squeezing a 410 MB file into 256 MB of space. Then silence, because a killed program can’t log its own death."},
  {q:"Is the machine out of memory?",cmd:"kubectl top nodes",min:1,fine:"Node",out:"NAME    CPU%  MEMORY%\nnode-a  22%   38%",say:"The machine has plenty free. The limit is on this one container."},
  {q:"What changed?",cmd:"kubectl rollout history deployment/recs",min:1,out:"8  product model v8 (180 MB)\n9  product model v9 (410 MB), today 10:55",say:"The new model file is more than twice the size of the old one."},
  {q:"Is the database OK?",cmd:"CloudWatch: RDS connections",min:2,fine:"Database",out:"connections 22 of 200",say:"The database is fine."}],
 fixes:[
  {t:"Raise its memory limit to 768 MB",cmd:"kubectl set resources deployment/recs --limits=memory=768Mi",min:3,ok:1,after:"Both pods load the model and stay up."},
  {t:"Go back to model v8",cmd:"kubectl rollout undo deployment/recs",min:3,ok:1,after:"The smaller model fits, and the page fills in again. Raise the limit before you try v9 again."},
  {t:"Delete the pods so they start fresh",min:2,after:"New pods, same limit, same file. They die the same way."},
  {t:"Run six copies instead of two",min:3,after:"Now six of them are crashing."},
  {t:"Remove the memory limit",min:3,ok:1,risky:1,after:"It runs. But the next memory leak can now eat the whole machine and take its neighbours down too."}],
 front:"The container exceeded its memory limit and the kernel OOM-killed it: exit code 137, CrashLoopBackOff.",back:"The program needed a bigger room than it was given.",
 senior:["Get the pods, then describe one. The reason is written there.","Exit code 137 plus OOMKilled means the memory limit.","Give it room, or go back to the version that fits."],
 again:["Set limits from real use plus some headroom, not by guessing.","Raise an alarm when a container passes 80% of its limit."],
 line:"CrashLoopBackOff only says it keeps dying. I’d run describe to see why, and OOMKilled with exit code 137 tells me it hit its memory limit. Then I’d raise the limit or roll back, and check whether it’s a leak.",
 terms:["err-oomkilled","err-crashloopbackoff","exit-code-137","limit","pod","request"]},

{id:"access-denied",name:"Nobody can open their reports",at:"Monday 09:20",page:"reports: every download fails with 403 since 09:12.",rate:60,bad:.9,par:7,
 map:["Login","Reports app","Permissions","File storage"],cause:"Permissions",
 looks:[
  {q:"What does the app’s log say?",cmd:"aws logs tail /reports/app --since 10m",min:2,key:1,odd:"Permissions",out:"AccessDenied: assumed-role/reports-app is not\nauthorized to perform: s3:GetObject on resource:\n\"arn:aws:s3:::acme-reports/2026/05.pdf\"",say:"The app’s role isn’t allowed to read the report files."},
  {q:"What does the role’s policy allow?",cmd:"aws iam get-role-policy --role-name reports-app --policy-name read-reports",min:2,key:1,odd:"Permissions",out:"\"Effect\":   \"Allow\",\n\"Action\":   \"s3:GetObject\",\n\"Resource\": \"arn:aws:s3:::acme-reports\"",say:"It allows reading the bucket itself, not the files inside it. The files need `/*` on the end."},
  {q:"Who changed it?",cmd:"CloudTrail: events for reports-app",min:2,odd:"Permissions",out:"09:11  PutRolePolicy  reports-app  by dana",say:"Someone tidied the policy a minute before the first failure."},
  {q:"Do the files exist?",cmd:"aws s3 ls s3://acme-reports/2026/",min:1,fine:"File storage",out:"2026-06-01 06:00  184223  05.pdf",say:"Yes. The files are where they should be."},
  {q:"Can people still log in?",cmd:"dashboard: logins per minute",min:1,fine:"Login",out:"logins: 31 a minute (normal)",say:"Logging in works. It’s the next step that fails."},
  {q:"Is the app running?",cmd:"aws elbv2 describe-target-health",min:1,fine:"Reports app",out:"healthy targets: 2 of 2",say:"The app is up."}],
 fixes:[
  {t:"Point the policy at the files: acme-reports/*",min:3,ok:1,after:"The role can read the files again, and nothing else. Downloads work."},
  {t:"Make the bucket public",min:12,after:"Downloads work, for everyone on the internet, salaries included. Security closes the bucket and you start again."},
  {t:"Give the role AdministratorAccess",min:2,ok:1,risky:1,after:"It works. It also means that whoever breaks into this small app now owns the whole account."},
  {t:"Restart the app",min:3,after:"It wakes up with the same permissions and gets the same answer: no."}],
 front:"The IAM policy named the bucket ARN, not the object ARN, so s3:GetObject was implicitly denied.",back:"The permission slip said \"the cabinet\" when it had to say \"the papers in the cabinet\".",
 senior:["Read the whole error. It names who, what action and which thing.","Put it next to the policy and find the word that doesn’t match.","Fix that one word. Never widen the door to get past a lock."],
 again:["Change permissions through code and review, not by hand.","Test a new policy with the IAM policy simulator first."],
 line:"An AccessDenied error names the role, the action and the resource, so I’d compare those three with the policy. Here the policy named the bucket instead of its objects. I’d fix that one line and keep it least privilege.",
 terms:["iam-policy","role","least-privilege","cloudtrail","err-403","object-storage"]},

{id:"leaked-key",name:"The bill jumped to $14,000 overnight",at:"Saturday 07:15",page:"Budget alarm: $14,212 spent today. A normal day is $230.",rate:26,bad:.8,par:10,dots:"Each dot is a server. Orange ones aren’t yours.",
 map:["Website","Build robot","Your own login","AWS prices"],cause:"Build robot",
 looks:[
  {q:"What are we paying for?",cmd:"Cost Explorer: today, by service and region",min:2,key:1,out:"EC2  g5.48xlarge x 96  us-west-2  $14,004",say:"96 giant GPU machines in Oregon. You only ever use Virginia."},
  {q:"Who started them?",cmd:"CloudTrail: RunInstances in us-west-2",min:2,key:1,odd:"Build robot",out:"user: ci-bot\naccess key: AKIA...7Q2M\nfrom: 198.51.100.23 (never seen before)",say:"Someone used your build robot’s key, from an address you don’t know."},
  {q:"How did they get the key?",cmd:"GitHub: secret scanning alerts",min:2,odd:"Build robot",out:"AKIA...7Q2M in acme/website, file .env\npublic repo, pushed 21:40",say:"A teammate pushed the key to a public repo last night. Bots find those within minutes."},
  {q:"What else did that key do?",cmd:"CloudTrail: all events by ci-bot since 21:40",min:2,odd:"Build robot",out:"22:14  CreateUser       backup-admin\n22:15  CreateAccessKey  backup-admin",say:"It also made a second user: a spare way in for later. That has to go too."},
  {q:"Is it just a busy day?",cmd:"dashboard: visitors",min:1,fine:"Website",out:"visitors today: 8,120 (normal)",say:"Nothing special about today. This isn’t customers."},
  {q:"Did someone log in as you?",cmd:"CloudTrail: ConsoleLogin",min:1,fine:"Your own login",out:"1 login today: you, 07:16, with MFA",say:"Only you. Your own login is safe."}],
 fixes:[
  {t:"Switch the key off, then remove the machines and the extra user",cmd:"aws iam update-access-key --user-name ci-bot --access-key-id AKIA...7Q2M --status Inactive",min:6,ok:1,after:"The thief is locked out. The machines go, and this time they stay gone."},
  {t:"Delete the 96 machines",min:5,after:"They’re gone for ninety seconds. Then 96 more appear, because the key still works."},
  {t:"Delete the file from GitHub",min:3,after:"Too late. The key was copied last night, and it’s still in the repo’s history."},
  {t:"Change your own password",min:3,after:"The thief isn’t using your password. An access key works without one."}],
 front:"A long-lived IAM access key leaked in a public repository and was used to launch GPU instances.",back:"Someone found your spare key on the street and moved in.",
 senior:["Find out who is spending, not just what.","Take away the key first. Everything else grows back until you do.","Then look for what the thief left behind."],
 again:["Give robots short-lived roles instead of keys. GitHub can do this with OIDC.","Turn on secret scanning with push protection, and block regions you don’t use.","Tell AWS Support straight away. They sometimes refund it."],
 line:"With a leaked key I’d deactivate it first, because deleting machines is pointless while the attacker can start more. Then I’d use CloudTrail to find everything that key touched, clean it up, and replace the key with a role.",
 terms:["access-key","role","cloudtrail","sso-oidc","guardduty","blast-radius"]},

{id:"disk-full",name:"Sign-ups stopped working",at:"Sunday 16:44",page:"signup: every new account fails. Reading pages still works.",rate:90,bad:.35,par:7,
 map:["Load balancer","App","Disk","Memory"],cause:"Disk",
 looks:[
  {q:"What does the database’s log say?",cmd:"journalctl -u postgresql -n 2",min:2,key:1,odd:"Disk",out:"ERROR: could not extend file \"base/16384/2619\":\nNo space left on device",say:"The database wants to write something down and there’s no room."},
  {q:"How full is the disk?",cmd:"df -h /var",min:1,key:1,odd:"Disk",out:"Filesystem    Size  Used  Avail  Use%\n/dev/nvme1n1  200G  200G  0      100%",say:"Completely full."},
  {q:"What’s taking the space?",cmd:"du -sh /var/* | sort -h | tail -2",min:2,key:1,odd:"Disk",out:"31G   /var/lib\n164G  /var/log",say:"164 GB of logs. Nearly all of it is one file, `debug.log`."},
  {q:"What changed?",cmd:"git log --since='7 days ago' --oneline",min:1,out:"b81f22c  turn on debug logging to chase a bug (6 days ago)",say:"Someone switched on extra logging last week and forgot about it."},
  {q:"Is the server out of memory?",cmd:"free -h",min:1,fine:"Memory",out:"total 32G   used 9G   available 22G",say:"Memory is fine. Memory and disk are different things."},
  {q:"Is the app overloaded?",cmd:"uptime",min:1,fine:"App",out:"load average: 0.31, 0.28, 0.25",say:"The server is almost asleep."}],
 fixes:[
  {t:"Empty the log file in place",cmd:"truncate -s 0 /var/log/app/debug.log",min:2,ok:1,after:"161 GB comes back at once, and sign-ups work. Now switch debug logging off."},
  {t:"Delete the log file",cmd:"rm /var/log/app/debug.log",min:2,after:"The disk is still 100% full. The app still has the file open, so Linux keeps the space until the app lets go. Interviewers love this one."},
  {t:"Make the disk bigger",cmd:"aws ec2 modify-volume, then grow the filesystem",min:12,ok:1,slow:1,after:"It works. At this rate the log fills the new space too, in about a week."},
  {t:"Restart the database",min:5,bad:1,after:"It won’t start again. Postgres needs a little free space to start, and there isn’t any. Now nothing works."}],
 front:"An unrotated debug log filled the volume, so Postgres could no longer extend its data files.",back:"The notebook was full, so nothing new could be written down.",
 senior:["Notice what still works. Reading is fine and writing fails, so think disk.","Run `df` to see how full it is, then `du` to see what’s filling it.","Free the space without deleting a file that’s still open."],
 again:["Rotate logs, so old ones are removed by themselves.","Raise an alarm at 80% full, not at 100%."],
 line:"Reads worked and writes failed, so I’d suspect the disk. I’d run df, then du to find the big file, and truncate it instead of deleting it, because a deleted file that’s still open keeps its space.",
 terms:["err-no-space-left-on-device","log","block-storage","metrics","relational-database-postgres"]},

{id:"dns-move",name:"Half your visitors reach a dead server",at:"Tuesday 11:05",page:"shop: 46% of visitors can’t connect. You moved to a new load balancer at 09:00.",rate:210,bad:.46,par:8,
 map:["DNS answers","New load balancer","App servers","Old server"],cause:"DNS answers",
 looks:[
  {q:"Where does the name lead, asked from here?",cmd:"dig +short shop.example.com",min:1,out:"203.0.113.80",say:"To the new load balancer. So it works for you, which is why nobody on the team noticed."},
  {q:"And asked from somewhere else?",cmd:"dig shop.example.com @8.8.8.8",min:1,key:1,odd:"DNS answers",out:"shop.example.com.  71204  IN  A  198.51.100.14",say:"Google’s DNS still hands out the old address, and will for another 71,204 seconds. That’s almost 20 hours."},
  {q:"How long may others remember an answer?",cmd:"aws route53 list-resource-record-sets",min:1,key:1,odd:"DNS answers",out:"shop.example.com  A  TTL 86400  (at the time of the move)",say:"A whole day. Anyone who asked yesterday keeps the old address until tomorrow."},
  {q:"What happened to the old server?",cmd:"CloudTrail: shop-old",min:2,key:1,odd:"Old server",out:"10:02  StopInstances  shop-old  by you",say:"It was switched off an hour after the move, while people were still being sent to it."},
  {q:"Is the new load balancer healthy?",cmd:"aws elbv2 describe-target-health",min:1,fine:"New load balancer",out:"healthy targets: 6 of 6",say:"The new side works perfectly for everyone who finds it."},
  {q:"Is the app throwing errors?",cmd:"dashboard: error rate",min:1,fine:"App servers",out:"errors: 0.1% of requests that arrive",say:"No. The missing visitors never get this far."}],
 fixes:[
  {t:"Switch the old server back on for a day",cmd:"aws ec2 start-instances --instance-ids i-0d4f",min:4,ok:1,after:"People with the old address get a working shop again. Tomorrow you can switch it off for good."},
  {t:"Change the DNS record again",min:3,after:"The record was already right. The trouble is everyone who wrote down yesterday’s answer and won’t ask again until it expires."},
  {t:"Add servers behind the new load balancer",min:4,after:"The new side was never short of servers. The lost visitors don’t reach it."},
  {t:"Do nothing. It will sort itself out.",min:1187,ok:1,slow:1,after:"It does. Twenty hours later."}],
 front:"Resolvers served a cached A record with a 24-hour TTL after the old target was stopped.",back:"People still had yesterday’s address written down, and you’d locked the old building.",
 senior:["\"Works for me\" and \"broken for half\" together smell like DNS.","Ask a different resolver, and read the seconds left.","Keep the old place open until the old answers run out."],
 again:["Lower the TTL to 60 seconds at least a day before any move.","Switch the old side off only when its traffic is zero."],
 line:"It worked for some people and not for others right after a move, so I’d check what other resolvers return and how long is left on the TTL. The fix is to keep the old address alive until the cached answers expire.",
 terms:["dns","ttl","cutover","ip-address","load-balancer"]},

{id:"wrong-door",name:"The new app can’t reach its database",at:"Wednesday 10:12",page:"billing-v2: every request fails with \"connection timed out\".",rate:120,bad:.95,par:7,
 map:["DNS","Billing app","Firewall","Database"],cause:"Firewall",
 looks:[
  {q:"What does the app’s log say?",cmd:"kubectl logs deployment/billing-v2 --tail=1",min:2,key:1,out:"dial tcp 10.0.3.15:5432: i/o timeout",say:"The app knocks on the database’s door and never hears a thing."},
  {q:"Can anything there reach that door?",cmd:"nc -zv -w 5 10.0.3.15 5432",min:1,key:1,odd:"Firewall",out:"nc: connect to 10.0.3.15 port 5432 (tcp) timed out",say:"Silence. If the message had arrived at a closed door, you’d hear \"refused\" at once. Silence means something on the way threw it out."},
  {q:"Is the database running?",cmd:"aws rds describe-db-instances",min:1,fine:"Database",out:"status: available\nconnections from billing-v1: 14",say:"Yes. The old app is talking to it right now."},
  {q:"Who does the database’s firewall let in?",cmd:"aws ec2 describe-security-groups --group-ids sg-db",min:2,key:1,odd:"Firewall",out:"inbound  tcp 5432  from sg-billing-v1",say:"Only the old app. The new one isn’t on the guest list."},
  {q:"Is the password right?",cmd:"aws secretsmanager describe-secret --secret-id billing/db",min:2,fine:"Billing app",out:"last changed 40 days ago, used today by v1",say:"It’s the same password the old app uses. And a wrong password gives you an error, not silence."},
  {q:"Does the name lead to the right place?",cmd:"dig +short db.internal",min:1,fine:"DNS",out:"10.0.3.15",say:"Yes, that’s the database."}],
 fixes:[
  {t:"Let the new app’s group in on port 5432",cmd:"aws ec2 authorize-security-group-ingress --group-id sg-db --protocol tcp --port 5432 --source-group sg-billing-v2",min:2,ok:1,after:"The next knock is answered. Billing works, and only the two apps can get in."},
  {t:"Open port 5432 to 0.0.0.0/0",min:2,ok:1,risky:1,after:"It works. It also tells the firewall that anyone may talk to the database. Only the private subnet is saving you now."},
  {t:"Restart the database",min:5,after:"It comes back and still ignores the new app. The old app was cut off for five minutes too."},
  {t:"Give the app a longer timeout",min:4,after:"Now it waits 60 seconds to fail instead of 10."}],
 front:"The database’s security group had no inbound rule for the new service’s security group, so packets were dropped silently.",back:"The new app wasn’t on the guest list, and the doorman doesn’t explain himself.",
 senior:["Read the word. Timed out means blocked on the way. Refused means you got there and nobody was listening.","Check the guest list of the thing you’re trying to reach.","Let in that one app, on that one door."],
 again:["Create the firewall rule in the same Terraform change as the new app.","Let groups in, not addresses, so it keeps working when servers change."],
 line:"Timed out and refused mean different things. A timeout means packets are being dropped, so I’d check the security group on the database and add the new app’s group on port 5432, not open it to everyone.",
 terms:["security-group","err-connection-timed-out","err-connection-refused","port-5432","private-subnet","timeout"]},

{id:"zone-down",name:"A third of requests just disappear",at:"Monday 03:12",page:"shop: 33% of requests time out. Nobody released anything.",rate:540,bad:.33,par:8,
 map:["Zone A","Zone B","Zone C","Main database"],cause:"Zone A",
 looks:[
  {q:"Which servers are failing?",cmd:"aws elbv2 describe-target-health",min:1,key:1,odd:"Zone A",out:"us-east-1a  0 of 4 healthy\nus-east-1b  4 of 4 healthy\nus-east-1c  4 of 4 healthy",say:"Every broken one is in the same building."},
  {q:"What does AWS say?",cmd:"AWS Health Dashboard",min:1,key:1,odd:"Zone A",out:"us-east-1: connectivity issues in a single\nAvailability Zone (use1-az4)",say:"AWS confirms it: one data center is in trouble."},
  {q:"Can the other two zones carry everyone?",cmd:"CloudWatch: CPU by zone",min:2,key:1,out:"1b  58%\n1c  61%",say:"Just about. Each goes from a third of the traffic to half, so about 90%. Add servers there too."},
  {q:"Where is the main database?",cmd:"aws rds describe-db-instances",min:2,fine:"Main database",out:"primary: us-east-1b\nstandby: us-east-1a",say:"In zone B, so it’s safe. Its standby is in the broken zone, so for now you have no spare."},
  {q:"What did we change?",cmd:"check releases",min:1,out:"no releases since Friday",say:"Nothing. This one isn’t your fault, but it’s still your problem."},
  {q:"Is zone B all right?",cmd:"ssh into one server in 1b",min:2,fine:"Zone B",out:"load average: 1.9   network: normal",say:"Zone B is working normally."}],
 fixes:[
  {t:"Move traffic away from zone A and add servers in B and C",cmd:"aws arc-zonal-shift start-zonal-shift --away-from use1-az4",min:4,ok:1,after:"Errors fall to zero within a minute or two. B and C run warm until the new servers join."},
  {t:"Restart the four broken servers",min:6,after:"They’re in a building with no network. They can’t hear you."},
  {t:"Wait for AWS to fix it",min:95,ok:1,slow:1,after:"They do, an hour and a half later. You had two healthy zones the whole time."},
  {t:"Move everything to another region, now",min:60,after:"You’ve never practised it. An hour in, half the pieces are missing over there."}],
 front:"An Availability Zone impairment failed every target in us-east-1a. A zonal shift drained it.",back:"One of three buildings went dark, so you sent everyone to the other two.",
 senior:["Group the failures. All in one zone means it’s the zone.","Check that what’s left can carry the load.","Shift traffic away first, and let AWS repair its building."],
 again:["Keep enough spare room that losing a zone is boring.","Practise it. Switch a zone off on purpose, on a quiet Tuesday."],
 line:"All the failures were in one zone, so I’d shift traffic to the other two, add capacity there because they’d be near 90%, and check where the database primary and its standby were. Then I’d wait for AWS to recover the zone.",
 terms:["availability-zone","high-availability","health-check","multi-az-standby","blast-radius","chaos-engineering"]},

{id:"retry-storm",name:"The database is back, but the site isn’t",at:"Thursday 13:40",page:"shop: 88% errors. The database came back 10 minutes ago.",rate:640,bad:.88,par:10,
 map:["Shop app","Cache","Network","Database"],cause:"Shop app",
 looks:[
  {q:"Is the database really back?",cmd:"CloudWatch: RDS CPU, connections",min:1,key:1,odd:"Database",out:"status       available\nCPU          100%\nconnections  500 of 500",say:"It’s up, and drowning."},
  {q:"How much traffic is arriving?",cmd:"dashboard: requests per minute",min:1,key:1,odd:"Shop app",out:"48,000 a minute (normal: 6,000)",say:"Eight times normal. Those aren’t new customers. It’s the same requests, sent again and again."},
  {q:"What does the app do when a request fails?",cmd:"grep -A3 retry config/http.yaml",min:2,key:1,odd:"Shop app",out:"retry:\n  attempts: 10\n  wait: 0",say:"It tries again at once, up to ten times. The app is shouting at a database that’s trying to stand up."},
  {q:"Is the cache helping?",cmd:"redis-cli info stats",min:2,odd:"Cache",out:"hit rate: 2% (normal: 94%)",say:"The cache emptied during the outage, so nearly every request goes all the way to the database."},
  {q:"Is the network healthy?",cmd:"ping -c 20 db.internal",min:1,fine:"Network",out:"0% packet loss, average 0.5 ms",say:"The network is fine."},
  {q:"Was there a release?",cmd:"check releases",min:1,out:"none today",say:"No. This is the same code as yesterday, meeting a bad day."}],
 fixes:[
  {t:"Turn most requests away, then let them back in bit by bit",min:6,ok:1,after:"The database catches its breath and the cache fills up. Six minutes later everyone is back in."},
  {t:"Restart the database",min:5,bad:.95,after:"It comes back to the same crowd at the door. Errors hit 95%."},
  {t:"Add more app servers",min:5,bad:.92,after:"More servers, more retries, more lines into a database that’s already full."},
  {t:"Let the app retry 20 times instead of 10",min:3,bad:.97,after:"You’ve doubled the storm."}],
 front:"Synchronised retries without backoff, plus a cold cache, kept the recovered database saturated: a metastable failure.",back:"Everyone kept knocking at once, so nobody could get in.",
 senior:["Ask why it’s still down now that the cause is gone.","Compare traffic with normal. Eight times is a retry storm.","Cut the load, let it recover, then open up slowly."],
 again:["Retry with waits that grow and are random: exponential backoff with jitter.","Add a circuit breaker, so apps stop calling something that’s down."],
 line:"When the cause is fixed and the system still can’t recover, I’d suspect a retry storm. I’d shed load so the database can catch up and the cache can warm, let traffic back gradually, and add backoff with jitter afterwards.",
 terms:["exponential-backoff-with-jitter","circuit-breaker","rate-limiting","cache-redis","graceful-degradation"]},

{id:"stuck-queue",name:"Order emails are six hours late",at:"Friday 18:02",page:"emails: 214,000 messages waiting. Normal is under 50.",rate:25,bad:.85,par:10,dots:"Each dot is about 1,000 emails. Orange ones are stuck.",
 map:["Shop","Queue","Email worker","Email company"],cause:"Queue",
 looks:[
  {q:"Is the email worker running?",cmd:"kubectl get pods -l app=email-worker",min:1,out:"3 of 3 running   CPU 4%",say:"It’s running and hardly doing anything. Something is holding it up."},
  {q:"What does the worker’s log say?",cmd:"kubectl logs deployment/email-worker --tail=3",min:2,key:1,odd:"Queue",out:"ERROR order 88412: bad address \"sam@@example.com\"\nERROR order 88412: bad address \"sam@@example.com\"\nERROR order 88412: bad address \"sam@@example.com\"",say:"It’s stuck on one order with a typo in the address, over and over."},
  {q:"How often has that message been tried?",cmd:"aws sqs receive-message --queue-url .../emails.fifo",min:2,key:1,odd:"Queue",out:"ApproximateReceiveCount: 9412",say:"9,412 times. This queue is strictly first in, first out, so everyone behind it waits."},
  {q:"Is there a place for bad messages?",cmd:"aws sqs get-queue-attributes --attribute-names RedrivePolicy",min:1,key:1,odd:"Queue",out:"RedrivePolicy: none",say:"No. A message that can’t be handled has nowhere to go, so it goes round for ever."},
  {q:"Is the email company down?",cmd:"open their status page",min:1,fine:"Email company",out:"Sending: operational",say:"They’re fine."},
  {q:"Is the shop still taking orders?",cmd:"dashboard: orders per minute",min:1,fine:"Shop",out:"orders: 41 a minute (normal)",say:"Yes. That’s what a queue is for: orders carry on while emails wait."}],
 fixes:[
  {t:"After 5 tries, move a message to a side queue",cmd:"aws sqs set-queue-attributes: RedrivePolicy, maxReceiveCount 5",min:5,ok:1,after:"Order 88412 steps aside, and the worker tears through the backlog."},
  {t:"Add 20 more workers",min:4,after:"Twenty more workers, all waiting behind the same message."},
  {t:"Empty the queue",cmd:"aws sqs purge-queue",min:2,ok:1,risky:1,after:"The line is gone. So are 214,000 order confirmations, for good."},
  {t:"Restart the workers",min:3,after:"They wake up, take the first message, and fail on it again."}],
 front:"A poison message blocked its FIFO message group because no dead-letter queue was configured.",back:"One bad letter jammed the machine, and there was no tray for bad letters.",
 senior:["Running but idle means blocked, not broken.","Find the message that keeps coming back.","Give bad messages somewhere to go, then look at them calmly."],
 again:["Give every queue a dead-letter queue from day one, with an alarm on it.","Check the email address when the order comes in."],
 line:"The worker was healthy but idle, so I’d look for a message that keeps failing. One bad message was blocking a FIFO queue. I’d add a dead-letter queue with a retry limit, so it steps aside and the rest flows.",
 terms:["queue-sqs","dead-letter-queue","loose-coupling","idempotent","logs"]}
];

const A=window.APP,{$,esc,fmt,shuffle,plural,BY,rec,more}=A,byId=Object.fromEntries(CALLS.map(c=>[c.id,c]));
const money=n=>"$"+Math.round(n).toLocaleString("en-US");
let C=null,tick=0;
const fresh=id=>({id,min:0,seen:[],said:[],tried:[],bad:byId[id].bad,done:null,looks:shuffle(byId[id].looks.map((_,i)=>i)),fixes:shuffle(byId[id].fixes.map((_,i)=>i))});
const stars=(c,s)=>{const f=c.fixes[s.tried.at(-1)];return f.risky||f.slow?1:s.min<=c.par?3:s.min<=c.par*2?2:1};
const pips=n=>`<span class="pips" aria-label="${n} of 3">${[1,2,3].map(i=>`<i class="${i<=n?"on":""}"></i>`).join("")}</span>`;
const next=()=>CALLS.find(c=>!A.got("call",c.id))||CALLS.reduce((a,c)=>(A.got("call",c.id)[0]<A.got("call",a.id)[0]?c:a));

function list(){
  C=null;clearInterval(tick);const n=CALLS.filter(c=>A.got("call",c.id)).length;
  A.frame("On call",`<div class="gwrap"><h1 class="gh" tabindex="-1">Twelve ways the internet breaks</h1><p class="lead">Every check costs minutes, and every minute costs money. Find the cause, then pick the fix. ${n?`You’ve fixed ${n} of ${CALLS.length}.`:"Start with the first one. It’s the most common outage there is."}</p>
  <ol class="cases">${CALLS.map(c=>{const g=A.got("call",c.id);return`<li><button data-call="${c.id}"><span>${fmt(c.name)}</span><small>${g?`${pips(g[0])} best ${g[3]} min, senior ${c.par}`:"Not tried yet"}</small></button></li>`}).join("")}</ol></div>`);
}
function open(id){C=fresh(id&&byId[id]?id:next().id);A.sfx("page");draw(true)}

function paint(){ // the wall of dots: a new random set fails each time
  const el=$("cDots");if(!el)return;const d=[...el.children],n=Math.round(d.length*C.bad),on=new Set(shuffle(d.map((_,i)=>i)).slice(0,n));
  d.forEach((e,i)=>e.className=on.has(i)?"x":"");
}
function calm(){const el=$("cDots");if(el)[...el.children].forEach((e,i)=>{e.style.transitionDelay=(i%30)*28+"ms";e.className=""})}
function count(from,to){ // the clock runs forward to the new time
  const c=byId[C.id],put=m=>{const t=plural(Math.round(m),"minute").split(" ");$("cMin").textContent=(+t[0]).toLocaleString("en-US");$("cMinW").textContent=t[1]+" down";$("cLost").textContent=money(m*c.rate);A.info(`${Math.round(m).toLocaleString("en-US")} min, ${money(m*c.rate)}`)};
  if(A.still()||from===to)return put(to);
  const t0=performance.now(),go=t=>{if(!$("cMin"))return;const k=Math.min(1,(t-t0)/650);put(from+(to-from)*k);if(k<1)requestAnimationFrame(go)};requestAnimationFrame(go);
}
function state(c,part){
  if(C.done&&part===c.cause)return["cause","the cause"];
  let s=["","not checked"];for(const i of C.seen){const l=c.looks[i];if(l.fine===part)s=["fine","fine"];if(l.odd===part)s=["odd","suspicious"]}return s;
}
function draw(first){
  const c=byId[C.id];
  A.frame("On call",`<div class="case">
  <section class="pager"><p class="when">${c.at}</p><h1 tabindex="-1">${fmt(c.page)}</h1>
    <div class="dots" id="cDots" aria-hidden="true">${"<i></i>".repeat(210)}</div><p class="cap">${fmt(c.dots||"Each dot is a customer request. Orange ones are failing.")}</p>
    <div class="nums"><p><b id="cMin">0</b><span id="cMinW">minutes down</span></p><p><b id="cLost">$0</b><span>${c.id==="leaked-key"?"more on the bill":"lost so far"}</span></p></div>
    <button class="hot" id="cNext" ${C.done?"":"hidden"}>Next outage</button></section>
  <div class="work">
    <ul class="map" id="cMap" aria-label="Parts that could be at fault"></ul>
    <section><h2>Look for clues</h2><div id="cLooks"></div></section>
    <section><h2>Fix it</h2><p class="note" id="cNote">A wrong fix costs minutes too. Try one whenever you feel sure.</p><div id="cFixes"></div></section>
    <section id="cEnd" hidden></section>
  </div></div>`);
  if(first&&!A.still())document.querySelector(".pager").classList.add("buzz");
  parts();count(C.min,C.min);paint();clearInterval(tick);
  if(C.done){calm();debrief(c)}else if(!A.still())tick=setInterval(()=>{if(!$("cDots")||C?.done)return clearInterval(tick);if(!document.hidden)paint()},1100);
}
function parts(newLook){
  const c=byId[C.id];
  $("cMap").innerHTML=c.map.map(p=>{const s=state(c,p);return`<li class="${s[0]}"><b>${p}</b><small>${s[1]}</small></li>`}).join("");
  $("cLooks").innerHTML=C.looks.map(i=>{const l=c.looks[i],seen=C.seen.includes(i);
    return seen?`<div class="clue${i===newLook?" new":""}"><p><b>${fmt(l.q)}</b><small>${plural(l.min,"min").replace("mins","min")}</small></p><code class="cmd">${esc(l.cmd)}</code><pre tabindex="0">${esc(l.out)}</pre>${C.said.includes(i)||C.done?`<p class="say">${fmt(l.say)}</p>`:`<button class="quiet" data-say="${i}">Say it in plain words</button>`}</div>`
    :`<button class="look" data-look="${i}" ${C.done?"disabled":""}><span>${fmt(l.q)}<code>${esc(l.cmd)}</code></span><small>${l.min} min</small></button>`}).join("");
  $("cFixes").innerHTML=C.fixes.map(i=>{const f=c.fixes[i],t=C.tried.includes(i);
    return t?`<div class="clue tried ${f.ok?"won":"lost"}"><p><b>${fmt(f.t)}</b><small>${f.ok?"Fixed it":"Didn’t work"}</small></p>${f.cmd?`<code class="cmd">${esc(f.cmd)}</code>`:""}<p>${fmt(f.after)}</p></div>`
    :`<button class="look" data-fix="${i}" ${C.done?"disabled":""}><span>${fmt(f.t)}</span><small>${C.done||f.min>60?"":f.min+" min"}</small></button>`}).join("");
}
function debrief(c){
  const f=c.fixes[C.tried.at(-1)],s=stars(c,C),blind=!C.seen.some(i=>c.looks[i].key),un=c.terms.filter(t=>BY[t]&&!rec(t)[0]);
  const word=f.risky?"Fixed, but a senior wouldn’t ship that":f.slow?"Fixed, the slow way":s===3?"Fixed at senior pace":s===2?"Fixed. Solid work":"Fixed in the end";
  $("cNote").hidden=true;$("cEnd").hidden=false;
  $("cEnd").innerHTML=`<h2 class="gh" tabindex="-1">${fmt(word)}</h2><p>${pips(s)} You took ${C.min.toLocaleString("en-US")} minutes and it cost ${money(C.min*c.rate)}. A senior takes about ${c.par} minutes${s<3?" and "+money(c.par*c.rate):""}.${blind?" You fixed it without a clue, so it was partly luck. In an interview, always say how you knew.":""}</p>
  <div class="fb"><div><small>The complex front</small><p>${fmt(c.front)}</p></div><div><small>The simple backend</small><p>${fmt(c.back)}</p></div></div>
  <h3>How a senior works it</h3><ol>${c.senior.map(x=>`<li>${fmt(x)}</li>`).join("")}</ol>
  <h3>So it can’t happen again</h3><ul>${c.again.map(x=>`<li>${fmt(x)}</li>`).join("")}</ul>
  <h3>Say this in an interview</h3><blockquote>${fmt(c.line)}</blockquote>
  <h3>Terms in this outage</h3>${c.terms.map(t=>BY[t]?`<div class="tr"><span class="term">${fmt(BY[t].t)}</span><span>${fmt(BY[t].m)}</span>${more([t])}</div>`:"").join("")}
  <div class="row"><button class="hot" id="cNext2">Next outage</button><button id="cAll">All outages</button>${un.length?`<button id="cUp">Put ${un.length===1?"the new term":`the ${un.length} new terms`} next in my drill</button>`:""}</div>`;
}
function look(i){const c=byId[C.id],a=C.min;C.min+=c.looks[i].min;C.seen.push(i);A.sfx("tick");parts(i);count(a,C.min);paint();A.changed();
  const el=document.querySelector(".clue.new");el?.scrollIntoView({block:"nearest",behavior:A.still()?"auto":"smooth"});el?.querySelector("button")?.focus({preventScroll:true})}
function fix(i){
  const c=byId[C.id],f=c.fixes[i],a=C.min;C.min+=f.min;C.tried.push(i);
  if(f.ok){C.done=1;C.bad=0;A.joy(null,1,{ink:false,label:false,wave:true});A.beat("call",c.id,stars(c,C),C.min);parts();count(a,C.min);clearInterval(tick);calm();debrief(c);$("cNext").hidden=false;
    setTimeout(()=>$("cEnd")?.scrollIntoView({block:"start",behavior:A.still()?"auto":"smooth"}),A.still()?0:1100)}
  else{if(f.bad)C.bad=f.bad;A.sfx("bad");parts();count(a,C.min);paint();document.querySelector(".clue.tried:last-of-type")?.scrollIntoView({block:"nearest"})}
  A.changed();
}
A.games.call={
  open:id=>id==="list"?list():open(id),click(b){
    const d=b.dataset;
    if(d.call)open(d.call);
    else if(d.look&&!C.done)look(+d.look);
    else if(d.say){C.said.push(+d.say);parts();A.changed()}
    else if(d.fix&&!C.done)fix(+d.fix);
    else if(b.id==="cNext"||b.id==="cNext2")open();
    else if(b.id==="cAll")list();
    else if(b.id==="cUp"){A.queue(byId[C.id].terms);b.disabled=true;b.textContent="They’re next in your drill"}
  },
  close(){clearInterval(tick);C=null},snap:()=>C,resume(s){if(!s||!byId[s.id]){list();return}C=s;draw()},
  total:CALLS.length,next,CALLS,pips
};
}
