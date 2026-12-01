import 'package:flutter/material.dart';

import '../data/till_repo.dart';
import 'checkout_screen.dart';

/// The main screen: pick products into the ticket, then check out.
class SaleScreen extends StatefulWidget {
  const SaleScreen({super.key, required this.repo});

  final TillRepo repo;

  @override
  State<SaleScreen> createState() => _SaleScreenState();
}

class _SaleScreenState extends State<SaleScreen> {
  late final Future<List<Product>> _products = widget.repo.products();
  final List<CartLine> _ticket = [];
  String? _category;

  Future<void> _addProduct(Product p) async {
    final controller = TextEditingController();
    final qty = await showDialog<int>(
      context: context,
      builder: (c) => AlertDialog(
        title: const Text('Quantity'),
        content: TextField(controller: controller, keyboardType: TextInputType.number, autofocus: true),
        actions: [
          TextButton(onPressed: () => Navigator.pop(c), child: const Text('Cancel')),
          TextButton(onPressed: () => Navigator.pop(c, int.tryParse(controller.text)), child: const Text('OK')),
        ],
      ),
    );
    if (qty == null || qty <= 0) return;
    setState(() => _ticket.add(CartLine(p, qty)));
  }

  @override
  Widget build(BuildContext context) {
    final total = _ticket.fold(0, (sum, l) => sum + l.totalIqd);
    return Scaffold(
      appBar: AppBar(
        title: const Text('New ticket'),
        actions: [
          IconButton(icon: const Icon(Icons.inventory_2_outlined), onPressed: () => Navigator.pushNamed(context, '/products')),
        ],
      ),
      body: FutureBuilder<List<Product>>(
        future: _products,
        builder: (context, snap) {
          final all = snap.data ?? const <Product>[];
          final categories = {for (final p in all) p.category}.toList();
          final shown = all.where((p) => p.category == _category).toList();
          return Row(
            children: [
              Expanded(
                flex: 3,
                child: Column(
                  children: [
                    Wrap(
                      spacing: 8,
                      children: [
                        for (final c in categories)
                          ChoiceChip(label: Text(c), selected: c == _category, onSelected: (_) => setState(() => _category = c)),
                      ],
                    ),
                    Expanded(
                      child: GridView.count(
                        crossAxisCount: 4,
                        children: [
                          for (final p in shown)
                            Card(
                              child: InkWell(
                                onTap: () => _addProduct(p),
                                child: Center(child: Text('${p.name}\n${p.priceIqd} IQD', textAlign: TextAlign.center)),
                              ),
                            ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              Expanded(
                flex: 2,
                child: Column(
                  children: [
                    Expanded(
                      child: ListView(
                        children: [
                          for (final l in _ticket)
                            ListTile(title: Text('${l.quantity} × ${l.product.name}'), trailing: Text('${l.totalIqd} IQD')),
                        ],
                      ),
                    ),
                    Text('Total: $total IQD', style: Theme.of(context).textTheme.headlineSmall),
                    Row(
                      children: [
                        IconButton(icon: const Icon(Icons.delete_outline), onPressed: () => setState(_ticket.clear)),
                        Expanded(
                          child: FilledButton(
                            onPressed: _ticket.isEmpty
                                ? null
                                : () async {
                                    await Navigator.push(
                                      context,
                                      MaterialPageRoute<void>(
                                        builder: (_) => CheckoutScreen(repo: widget.repo, lines: List.of(_ticket)),
                                      ),
                                    );
                                    setState(_ticket.clear);
                                  },
                            child: const Text('Checkout'),
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ],
          );
        },
      ),
    );
  }
}
