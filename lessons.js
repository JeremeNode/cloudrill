// The teacher’s lessons. See teach.js for what each step can do.
window.LESSONS=[
{id:"down",name:"Why websites go down, and how they don’t",mins:2,terms:["single-point-of-failure","high-availability","load-balancer","horizontal-scaling","auto-scaling-group","failover"],steps:[
 {say:"Here’s a website. People ask for a page, and one computer sends it back.",do:[["node","p","person",1,2,"Your visitors"],["node","a","server",5,2,"Server"],["link","p","a"],["run","p"]]},
 {say:"Every white dot is one visitor. Right now, everybody gets an answer."},
 {try:"Break it. Tap the server to switch it off.",until:"kill",then:"So the fix for almost everything in the cloud starts with one idea: never have only one."},
 {say:"Let’s give it a twin, and put a doorman in front who shares the visitors out.",do:[["clear"],["node","p","person",0,2,"Your visitors"],["node","lb","balancer",4,2,"Load balancer"],["node","a","server",8,0,"Server A"],["node","b","server",8,4,"Server B"],["link","p","lb"],["link","lb","a"],["link","lb","b"],["run","p"]]},
 {say:"The doorman is called a load balancer. Every few seconds it asks each server: are you okay? That question is a health check.",do:[["ring","lb"]]},
 {try:"Now break one of the servers.",until:"kill",then:"Nobody noticed. In an interview, that’s high availability: something died, and the site stayed up."},
 {say:"But what if ten times as many people show up? Two servers won’t be enough, and you’d have to wake up and add more.",do:[["up","a"],["up","b"],["traffic",3],["ring","p"]]},
 {say:"So you give the cloud a rule instead. When the servers get busy, add one. When it’s quiet, take one away. That’s auto scaling.",do:[["auto","lb"],["traffic",5]]},
 {try:"Move the traffic slider to 10 and watch.",until:"traffic"},
 {say:"One weak spot is left. All those servers ask the same database. So keep a live copy in another building, ready to take over.",do:[["clear"],["node","p","person",0,2,"Your visitors"],["node","lb","balancer",3,2,"Load balancer"],["node","a","server",6,0,"Server A"],["node","b","server",6,4,"Server B"],["node","db","database",9,2,"Database"],["node","sb","standby",11,4,"Standby"],["link","p","lb"],["link","lb","a"],["link","lb","b"],["link","a","db"],["link","b","db"],["copy","db","sb"],["run","p"]]},
 {try:"Switch the database off and count to three.",until:"kill"},
 {ask:"What is a single point of failure?",opts:["The one thing that takes everything down with it","A server that has crashed once","The slowest part of a system"],right:0,yes:"Exactly. Seniors look at any drawing and ask: which of these boxes do I have only one of?",no:"Not quite. It’s the one thing that takes everything down with it. Seniors look for it in every drawing."},
 {say:"That’s most of system design, really. Find the box you only have one of, and add another.",do:[["pair","Highly available, horizontally scalable architecture","Never have only one, and add more when it’s busy"]]}]},

{id:"url",name:"What happens when you type in a URL",mins:2,terms:["dns","tls-the-s-in-https","port-443","load-balancer","cache-redis","cdn"],steps:[
 {say:"This is the most famous interview question there is. You type an address and press Enter. Then what?",do:[["node","b","browser",0,2,"Your browser"]]},
 {say:"First, your browser doesn’t know where that is. Computers use numbers, not names. So it asks the phone book of the internet, called DNS.",do:[["node","d","dns",3,0,"DNS"],["link","b","d"],["run","b",0.7]]},
 {say:"DNS answers with a number: an IP address. Your browser remembers it for a while. How long is called the TTL."},
 {say:"Now it can knock on the right door. Port 443, the door for secure websites. They shake hands and agree on a secret code. That’s TLS, the S in HTTPS.",do:[["node","lb","balancer",4,3,"Load balancer"],["link","b","lb"],["ring","lb"]]},
 {say:"The load balancer picks a healthy server, and the server starts building your page.",do:[["node","s1","server",7,1,"Server 1"],["node","s2","server",7,5,"Server 2"],["link","lb","s1"],["link","lb","s2"]]},
 {say:"It needs your data. It looks in the cache first, because that’s fast. If it isn’t there, it asks the database.",do:[["node","c","cache",10,1,"Cache"],["node","db","database",10,5,"Database"],["link","s1","c"],["link","s2","c"],["link","c","db"]]},
 {say:"Then the page travels all the way back to you. All of that usually takes less than a second.",do:[["run","b",1]]},
 {try:"Switch DNS off, and see why people say: it’s always DNS.",until:"kill",then:"In October 2025 a DNS problem at Amazon took down a big part of the internet for hours. The servers were fine. Nobody could find them."},
 {ask:"You see \"could not resolve host\". Which step failed?",opts:["DNS, the phone book","The database","The handshake"],right:0,yes:"Right. Resolve means: turn the name into a number. That’s DNS.",no:"It’s DNS. Resolve means: turn the name into a number."},
 {say:"Now say it out loud in five steps: name, handshake, doorman, server, data. That’s the answer they want.",do:[["pair","DNS resolution, TCP and TLS handshake, load balancing, application logic, data access","Find the number, knock, get sent to a server, fetch the data, send the page back"]]}]},

{id:"vpc",name:"Your private network, without the headache",mins:2,terms:["vpc","public-subnet","private-subnet","internet-gateway","nat-gateway","security-group"],steps:[
 {say:"Networking scares people because of the words. So picture a gated estate. The fence around it is called a VPC, and it’s yours alone.",do:[["zone","v",3,0,11,5,"VPC: your private estate"]]},
 {say:"Inside are two kinds of streets. One has a road to the outside world. That’s a public subnet. The other doesn’t. That’s a private subnet.",do:[["zone","pub",4,1,6,4,"Public subnet"],["zone","pri",8,1,11,4,"Private subnet"]]},
 {say:"The gate in the fence is the internet gateway. Visitors come in through it and meet the load balancer, on the public street.",do:[["node","p","person",0,2,"Visitors"],["node","gw","gateway",3,2,"Internet gateway"],["node","lb","balancer",5,2,"Load balancer"],["link","p","gw"],["link","gw","lb"],["run","p"]]},
 {say:"Your app and your database live on the private street. Nobody outside can even knock on their door.",do:[["node","app","server",8,2,"App"],["node","db","database",11,2,"Database"],["link","lb","app"],["link","app","db"]]},
 {ask:"What makes a subnet public?",opts:["A route to the internet gateway","The word public in its name","A password"],right:0,yes:"Yes. It’s only about the road. Same machines, different route table.",no:"It’s the road: a route to the internet gateway. The name means nothing to the network."},
 {say:"But your app still needs to go out sometimes, to download updates. For that there’s a NAT gateway: a one-way door. You can go out. Nobody can come in.",do:[["node","nat","gateway",5,5,"NAT gateway"],["ring","nat"]]},
 {say:"And every machine has its own doorman with a guest list. That’s a security group. The database’s list has one name on it: the app.",do:[["ring","db"],["ring","app"]]},
 {try:"Switch off the internet gateway and see who’s still running.",until:"kill",then:"Remember these two errors. Timed out means something on the way blocked you. Refused means you got there, and nobody was listening."},
 {say:"That’s a VPC. A fence, a gate, two streets, and a guest list on every door.",do:[["pair","A VPC with public and private subnets, an IGW, NAT and security groups","A fenced estate with one gate, a one-way door, and a guest list per house"]]}]},

{id:"k8s",name:"Containers and Kubernetes in plain words",mins:2,terms:["container","image","pod","kubernetes","deployment","readiness-probe"],steps:[
 {say:"A developer says: it works on my machine. So we ship the machine. Not the metal, just everything the app needs, packed in a box. That box is a container.",do:[["node","code","code",1,2,"Your app"],["node","img","file",4,2,"Image"],["link","code","img"]]},
 {say:"The recipe is a Dockerfile. The packed box is an image. When you open it and it runs, it’s a container. Recipe, frozen meal, dinner.",do:[["node","c1","container",7,2,"Container"],["link","img","c1"]]},
 {say:"One box is easy. Now imagine three hundred, on forty machines, and one of them crashes at night. You need a manager. That’s Kubernetes.",do:[["clear"],["node","p","person",0,2,"Visitors"],["node","sv","balancer",4,2,"Service"],["node","a","container",8,0,"Pod 1"],["node","b","container",8,2,"Pod 2"],["node","c","container",8,4,"Pod 3"],["link","p","sv"],["link","sv","a"],["link","sv","b"],["link","sv","c"],["run","p"]]},
 {say:"You never tell it what to do step by step. You tell it what you want: three copies, always. It looks, compares, and fixes the difference, over and over.",do:[["heal","a"],["heal","b"],["heal","c"],["note","n",11,2,"Wanted: 3"]]},
 {try:"Test that promise. Switch off a pod, then keep your hands off.",until:"kill"},
 {say:"That loop is the whole secret of Kubernetes. Wanted state on one side, real state on the other, and a robot that keeps them equal.",do:[["pair","A declarative control loop reconciling desired and actual state","You say what you want, and it keeps making it true"]]},
 {ask:"A pod says CrashLoopBackOff. What does that tell you?",opts:["It keeps starting and dying","The network is slow","The image is missing"],right:0,yes:"Right. It doesn’t say why. The why is in kubectl logs with the previous flag, or in describe.",no:"It keeps starting and dying. The why is in the logs, or in kubectl describe."},
 {say:"And one honest tip that sounds very senior: small teams often don’t need Kubernetes at all. Say that, then say when you would use it."}]},

{id:"iam",name:"Who’s allowed in: IAM made simple",mins:2,terms:["authentication","authorization","iam-policy","role","explicit-deny","least-privilege"],steps:[
 {say:"Two questions sound the same and aren’t. Who are you? And what may you do? The first is authentication. The second is authorization.",do:[["node","u","person",1,1,"Dana"],["node","r","robot",1,4,"Your app"],["node","s","storage",10,2,"Photos bucket"]]},
 {say:"In AWS, the second question is answered by a policy. It’s a small list: who may do which action, to which thing.",do:[["node","p","file",5,2,"Policy"],["link","u","p"],["link","r","p"],["link","p","s"]]},
 {say:"Three rules decide everything. If nobody said yes, it’s no. If somebody said yes, it’s yes. And if anybody said no, it’s no, whoever said yes.",do:[["note","a",5,0,"No beats yes. Silence means no."]]},
 {ask:"Dana has one policy that allows deleting photos, and one that denies it. Can she?",opts:["No. A deny always wins","Yes. An allow is enough","It depends which came first"],right:0,yes:"Exactly. That’s an explicit deny, and it’s the first thing to look for when access fails for no clear reason.",no:"No, she can’t. A deny always wins, whatever the order. It’s called an explicit deny."},
 {say:"People can carry a key. Programs shouldn’t, because keys get copied and leaked. Give a program a role instead: a badge it borrows for an hour, then hands back.",do:[["node","k","key",5,5,"Role: a borrowed badge"],["ring","r"]]},
 {say:"And give each one as little as possible. The photo robot may read photos. Not delete them, and not read salaries. That’s least privilege.",do:[["ring","s"]]},
 {say:"So when you read access denied, compare three things: who, which action, which thing. One of them doesn’t match.",do:[["pair","Evaluate principal, action, resource and conditions, with explicit deny taking precedence","Who wants to do what to which thing, and did anybody say no?"]]}]},

{id:"data",name:"Databases, caches and queues",mins:2,terms:["relational-database-postgres","cache-redis","queue-sqs","dead-letter-queue","read-replica","object-storage"],steps:[
 {say:"Here’s a shop. Every page asks the database something. A database is careful, and careful is slow.",do:[["node","p","person",0,2,"Shoppers"],["node","s","server",3,2,"Shop"],["node","db","database",8,2,"Database"],["link","p","s"],["link","s","db"],["run","p"]]},
 {say:"But most people ask the same few things. So keep the popular answers on a sticky note next to you. That’s a cache.",do:[["node","c","cache",6,0,"Cache"],["link","s","c"],["link","c","db"]]},
 {say:"Look at the bar under the database. Four out of five questions never reach it now.",do:[["ring","db"]]},
 {try:"Switch the cache off and watch the database.",until:"kill",then:"That’s why a cold cache can take a site down. The database only looked strong because the cache was helping."},
 {say:"Next trick. When someone orders, they shouldn’t wait while you send an email. So drop a note in a tray, and let a worker pick it up. The tray is a queue.",do:[["up","c"],["node","q","queue",6,4,"Queue"],["node","w","worker",10,4,"Email worker"],["link","s","q"],["link","q","w"]]},
 {try:"Switch the worker off. See if the shoppers notice.",until:"kill"},
 {ask:"One message fails every single time. Where should it go?",opts:["A dead letter queue","Back to the front, for ever","The database"],right:0,yes:"Yes. After a few tries it steps aside, so everyone behind it can move on.",no:"A dead letter queue. After a few tries it steps aside, so the rest can move on."},
 {say:"Pictures and videos don’t belong in a database at all. They go in object storage, like S3: a huge, cheap cupboard where every file has its own address.",do:[["up","w"],["node","o","storage",10,0,"S3"],["ring","o"]]},
 {say:"So: database for facts, cache for speed, queue for later, S3 for files.",do:[["pair","RDBMS, in-memory cache, asynchronous messaging and object storage","Facts, speed, later, and files"]]}]},

{id:"ship",name:"Changing things without breaking them",mins:2,terms:["ci","canary-release","infrastructure-as-code-terraform","terraform-plan","drift","pull-request"],steps:[
 {say:"Most outages start with a change. So the real skill isn’t never changing. It’s making every change small, and easy to undo.",do:[["node","p","person",0,2,"Everyone"],["node","lb","balancer",4,2,"Load balancer"],["node","v1","server",9,0,"Version 1"],["link","p","lb"],["link","lb","v1"],["run","p"]]},
 {say:"Say you have a new version. The old way: replace everything on Friday evening, and hope. The better way: let five people in a hundred try it first.",do:[["node","v2","server",9,4,"Version 2"],["share","lb","v1",95],["share","lb","v2",5],["link","lb","v2"]]},
 {say:"That’s a canary release. And oh no. Version 2 has a bug.",do:[["bad","v2"]]},
 {say:"Look how little orange there is. Five in a hundred had a bad minute, not everyone. Your alarm sees it, and you send everybody back.",do:[["ring","v2"],["share","lb","v1",100],["share","lb","v2",0]]},
 {ask:"Something broke right after a release. What do you do first?",opts:["Roll back, then look for the bug","Look for the bug, then roll back","Restart all the servers"],right:0,yes:"Yes. Stop the bleeding first. You can be clever once customers are safe.",no:"Roll back first. Stop the bleeding, then be clever once customers are safe."},
 {say:"Servers and networks deserve the same care. So don’t click them together. Write them down in a file, and let a tool build them. That’s Terraform.",do:[["clear"],["node","f","file",1,2,"Your file"],["node","t","robot",5,2,"Terraform"],["node","a","server",9,0,"Server"],["node","n","firewall",9,2,"Firewall"],["node","d","database",9,4,"Database"],["link","f","t"],["link","t","a"],["link","t","n"],["link","t","d"]]},
 {say:"First you run plan. It shows what would change, and touches nothing. Read it. If it says destroy next to a database, stop and breathe.",do:[["ring","d"]]},
 {say:"Then apply makes it real. Anyone can read the file, review it, and build the same thing again tomorrow.",do:[["pair","Infrastructure as code with progressive delivery and automated rollback","Write it down, try it on a few people, and keep an undo button"]]}]},

{id:"money",name:"Where the money goes",mins:2,terms:["on-demand","savings-plan","spot","right-sizing","egress","tagging"],steps:[
 {say:"The cloud is a taxi, not a car. The meter runs while you’re not looking. So the first question about any bill is: what’s running that nobody needs?",do:[["node","a","server",2,0,"Busy server"],["node","b","server",2,2,"Test server"],["node","c","server",2,4,"Forgotten server"],["node","m","money",9,2,"The bill"],["link","a","m"],["link","b","m"],["link","c","m"]]},
 {say:"Start with the forgotten ones. Turn off what nobody uses, and test machines at night. That’s free money, with no engineering at all.",do:[["kill","c"],["kill","b"]]},
 {say:"Then right-size. A server that’s ten percent busy is a bus with two passengers. Take the smaller one.",do:[["up","b"],["ring","a"]]},
 {say:"Only then ask for a discount. Promise to use the same amount for a year, and it gets a lot cheaper. That’s a savings plan."},
 {ask:"Why right-size before you buy a savings plan?",opts:["Or you promise to pay for waste for a year","Savings plans only work on small servers","It makes no difference"],right:0,yes:"Exactly. That order is what they listen for in an interview: delete, shrink, then commit.",no:"Because otherwise you promise to pay for the waste for a whole year. Delete, shrink, then commit."},
 {say:"Spot machines are even cheaper, because AWS can take them back with two minutes' notice. Great for work that can restart. Terrible for your only database.",do:[["node","s","server",5,5,"Spot server"],["ring","s"]]},
 {say:"And watch the door on the way out. Data coming in is free. Data leaving to the internet costs money. That’s called egress, and it surprises everybody once.",do:[["node","w","browser",11,4,"The internet"],["link","a","w"],["run","a",0.6]]},
 {say:"Last one: put a name tag on everything, so every dollar has an owner. People turn off what they pay for.",do:[["pair","FinOps: tagging, rightsizing, commitment discounts and egress optimisation","Turn it off, make it smaller, promise to stay, and write your name on it"]]}]}
];
