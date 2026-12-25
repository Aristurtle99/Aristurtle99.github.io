---
title: I paid an RL agent for being surprised. It learned to spin in circles.
date: 2026-12-25
summary: Building a curious agent, giving it a memory, and breaking it with a TV.
draft: false
image: assets/img/curious-card.png
image_alt: Chart: the curious agent's share of moves that are turns climbs from 29% to 96%
---

I trained an agent to get out of a small maze and it got there 100% of the time. Then I put the same code in a maze with four rooms and it got 0%.

![The two mazes: a small one with a key, and one with four rooms](../assets/img/curious-mazes.png)

The big one is just way harder. The agent only gets a reward at the exit. In the small maze random moves get there about 7% of the time, so it has something to learn from. In the big one random moves could never reach the exit, so it never got a single reward and never learned anything.

So I tried paying it for being surprised instead.

## The JEPA

To do that I needed something that can be surprised, so I built a JEPA. It takes what the agent sees right now and the action it's about to do, and predicts an embedding of what it'll see next (a summary, 64 numbers). If the prediction is wrong, that's surprise, and the agent gets paid for it.

![The JEPA guesses a summary of the next view. How wrong it is, is the surprise](../assets/img/curious-jepa.png)

There's a known problem with curious agents where if you put a TV full of static in front of them, they get stuck watching it, because static is always surprising. A JEPA kind of "understands" laws and rules and patterns, so I was hoping it would realise the static was just randomness and ignore it.

## It just kept on spinning

I was hoping it would go look at rooms it hadn't seen before and feel surprised, since that's a new view. Instead, every time it turned, it considered the new orientation a new view and got rewarded for that. So it just kept on spinning. 96% of its moves were turns, and it never reached the exit. Dead or Alive wrote a song about this.

![Share of moves that are turns, climbing to 96%](../assets/img/curious-spinner.png)

It only sees a 7×7 patch in front of it, so when it turns, the JEPA has to guess what was off to the side. And it never picks up on the pattern, because it can't. All it gets is the current view and the action, nothing about what it saw before. So on the second spin it makes the same wrong guess again. I even let it keep training while the agent was spinning, and turning got more surprising.

## Giving it a memory

So I gave it a memory. Every time it moves, it stores whatever new things it sees. If a move shows something that isn't stored yet, it gets rewarded, and if it doesn't, it gets nothing.

That fixed the spinning. The first spin still pays, but when it comes back around to the same view, it's already stored, so there's no reward. Now the only way to get more is to go through a door. It went from 0% to 81%.

Then I took the JEPA out and paid it for the memory alone, and that got 96%. Frustrating, because the JEPA was the part I'd spent days on. I ran both again on two more seeds and it was much closer (99% and 96% with the JEPA, 97% and 100% without). Over more episodes the JEPA one was still slightly behind every time though, so it isn't helping. It just isn't needed here.

## What if the JEPA had the memory?

When the memory alone won that first time, all hope felt lost. I thought perhaps a different JEPA would do better, so I went on a hunt. The whole problem was that the JEPA couldn't remember anything, so why not build the memory into the JEPA itself?

I had Claude run a JEPA with its own memory in the same maze, paid only for surprise, with no list of what it had already seen. It gave me a very funny result. This JEPA did get bored of spinning: after about one full spin, the turns were a lot less surprising. So the agent stopped spinning in circles and started fidgeting instead, turning a bit, moving a bit, turning again. A learned memory is never perfect, and the agent went and found the moves it was still bad at predicting. 59% of its moves were still turns, 89% of its reward came from moves that showed it nothing new, and it only reached the exit 12% of the time (9% on a second seed).

So the plain memory stayed.

## The TV

Then I put the TV in: two or three wall cells in the first room that change to a random picture after every move.

I thought the memory agent would get trapped, since it would keep treating the TV as something new, but I didn't think it would crash completely. It got 0%. The picture changes constantly, so it's continuously being rewarded, and it stays there. It makes more from watching TV than it would from finding the exit.

The JEPA one also got 0%, and this is the funniest conclusion of the whole experiment. The JEPA actually did learn to mostly ignore the static. But the TV brought back the spinning problem from before.

![Two trained agents in the same maze. The memory agent keeps facing the TV, the JEPA agent spins on the spot](../assets/img/curious-stare-vs-spin.gif)

*Memory only on the left, JEPA + memory on the right. The white box is the TV, the green square is the exit.*

Turning was always going to surprise the JEPA. The memory was the only thing stopping that from paying, because it could say "you've already seen this". With the TV flickering in view there's almost always something new, so the memory was already cooked and it couldn't escape.

I ran both of these on three seeds and got 0% every time.

![Success over training. Without the TV both agents learn to reach the exit, with it all six runs stay at zero](../assets/img/curious-tv.png)

The memory isn't the only problem though. Claude tried hiding the TV from one part of the agent at a time. When only the JEPA could see it, the agent still reached the exit 72%, 89% and 96% of the time, so the JEPA really can live with static. When the memory could see it too, it was 0% every time. But hiding it from just the memory didn't save it either (3%, 0% and 0%), because the agent is still looking at the static when it picks its moves.

## Five years too late

Along the way I found out that [NovelD](https://neurips.cc/virtual/2021/poster/26335) already did the "only pay for new things" idea in 2021, and [E3B](https://arxiv.org/abs/2210.05805) explained in 2022 why it stops working when everything looks new. Annoyed!! If I'd been the first person to do it I could've maybe turned this into a paper, but yeah, five years too late.

If I did it again I'd slow down a bit. I understand the code, but at some points I felt like I'd lost touch with it and had to go back and read a couple hundred lines.

## What I'd try next

I'd probably test it with a remote, so the TV only changes when the agent presses a button. There's backing for that being a nastier test. [Jarrett et al.](https://arxiv.org/abs/2211.10515) tried that kind of noise on BYOL-Explore, a curious agent whose world model also predicts summaries, a lot like my JEPA. It got trapped straight away and just kept pressing the button.

I'd also try different types of distractions, not just the TV I used. Even the papers don't use the same one. In [RIDE](https://arxiv.org/abs/2002.12292), from Meta, it's a single ball that changes to a random colour when the agent does a certain action, and their agent was fine with it. That's a lot milder than a wall that changes on every single move, so I'd want to see which ones mine survives, and if it breaks the same way every time.

What I'd want you to take from this is that the JEPA did its job and it still didn't matter, because the memory and the agent itself were still seeing the static. I only found that out by watching what the agent was actually doing. So yeah, mess around and find out.

*Code and all the main results are [on GitHub](https://github.com/Aristurtle99/curious-agent). All the main runs are mine. Claude ran the offshoot ones: the JEPA with its own memory, hiding the TV from parts of the agent, and the measurements showing that the normal JEPA mostly ignores the static.*
